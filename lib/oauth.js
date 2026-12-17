import * as oauth from 'oauth4webapi'
import { randomInt, createHmac } from 'node:crypto'
import { createTransport } from 'nodemailer'

const meta = 'v25.0'
const providers = {
  google: {
    issuer: 'https://accounts.google.com',
    authorization_endpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    token_endpoint: 'https://oauth2.googleapis.com/token',
    jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs',
    scope: 'openid email profile',
  },
  facebook: {
    issuer: 'https://www.facebook.com',
    authorization_endpoint: `https://www.facebook.com/${meta}/dialog/oauth`,
    token_endpoint: `https://graph.facebook.com/${meta}/oauth/access_token`,
    scope: 'public_profile,email',
  },
}
export function normalizeEmail(v) {
  if (typeof v !== 'string') return null
  const email = v.trim().toLowerCase()
  return email.length <= 254 &&
    /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(email)
    ? email
    : null
}
export function providerConfig(env = process.env) {
  const result = {}
  for (const [key, as] of Object.entries(providers)) {
    const id = env[key.toUpperCase() + '_CLIENT_ID'],
      secret = env[key.toUpperCase() + '_CLIENT_SECRET']
    if (!!id !== !!secret)
      throw Error('Niekompletna konfiguracja OAuth: ' + key)
    if (id) result[key] = { as, client: { client_id: id }, secret }
  }
  return result
}
export function createPinDelivery(env = process.env) {
  const mail = env.SMTP_URL ? createTransport(env.SMTP_URL) : null
  return async (email, pin) => {
    if (!mail) {
      if (env.NODE_ENV === 'production') throw Error('Brak SMTP')
      console.log('Kod lokalny Dziennika:', pin)
      return
    }
    await mail.sendMail({
      from: env.MAIL_FROM,
      to: { address: email },
      subject: 'Dziennik Klasowy — potwierdzenie adresu',
      text:
        'Kod potwierdzający dostęp do konta: ' +
        pin +
        '. Kod jest ważny 10 minut. Nie przekazuj go nikomu.',
    })
  }
}
export const pinCode = () => String(randomInt(10000000, 100000000))
const timeout = () => ({ signal: AbortSignal.timeout(10000) })
async function identity(config, flow, url) {
  const { as, client, secret } = config
  const params = oauth.validateAuthResponse(as, client, url, flow.state)
  const response = await oauth.authorizationCodeGrantRequest(
    as,
    client,
    oauth.ClientSecretPost(secret),
    params,
    flow.redirect,
    flow.verifier || oauth.nopkce,
    timeout(),
  )
  if (flow.provider === 'google') {
    const tokens = await oauth.processAuthorizationCodeResponse(
      as,
      client,
      response,
      { expectedNonce: flow.nonce, requireIdToken: true },
    )
    await oauth.validateApplicationLevelSignature(as, response, timeout())
    const { sub, email, email_verified, hd, name } =
      oauth.getValidatedIdTokenClaims(tokens)
    return {
      sub,
      email,
      name,
      trusted:
        email_verified === true &&
        (normalizeEmail(email)?.endsWith('@gmail.com') || !!hd),
    }
  }
  const tokens = await oauth.processAuthorizationCodeResponse(
    as,
    client,
    response,
  )
  const profile = new URL(
    `https://graph.facebook.com/${meta}/me?fields=id,name,email`,
  )
  profile.searchParams.set(
    'appsecret_proof',
    createHmac('sha256', secret).update(tokens.access_token).digest('hex'),
  )
  const res = await oauth.protectedResourceRequest(
    tokens.access_token,
    'GET',
    profile,
    undefined,
    undefined,
    timeout(),
  )
  if (!res.ok) throw Error('Brak profilu')
  const { id, email, name } = await res.json()
  return { sub: id, email, name, trusted: false }
}

// Both servers use the same flow, with distinct databases and session issuers.
export function federation({
  db,
  origin,
  home,
  table,
  create,
  enter,
  config = providerConfig(),
  deliver = createPinDelivery(),
}) {
  if (
    new URL(origin).origin !== origin ||
    (process.env.NODE_ENV === 'production' && !origin.startsWith('https://'))
  )
    throw Error('Nieprawidłowy adres OAuth')
  db.exec(
    'CREATE TABLE IF NOT EXISTS identities(provider TEXT NOT NULL,subject TEXT NOT NULL,uid INTEGER NOT NULL REFERENCES ' +
      table +
      '(id), PRIMARY KEY(provider,subject), UNIQUE(uid,provider))',
  )
  const enabled = Object.keys(config)
  const flows = new Map(),
    mailLimits = new Map()
  const active = table === 'users' ? ' AND active=1' : ''
  const findEmail = db.prepare(
    'SELECT id FROM ' + table + ' WHERE email=?' + active,
  )
  const findIdentity = db.prepare(
    'SELECT uid FROM identities JOIN ' +
      table +
      ' ON id=uid WHERE provider=? AND subject=?' +
      active,
  )
  const secure = origin.startsWith('https:') ? '; Secure' : ''
  const cookieName = table === 'users' ? 'dkAuth' : 'dkPreviewAuth'
  const cookie = (key, age) =>
    cookieName +
    '=' +
    key +
    '; Path=/auth; HttpOnly; SameSite=Lax; Max-Age=' +
    age +
    secure
  function attach(flow) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const existing = findEmail.get(flow.email)?.id
      // Refuse to link a different account if it appeared or changed during confirmation.
      if (existing !== flow.expected) throw Error('Account changed')
      const id = existing ?? create(flow.email, flow.name)
      db.prepare('INSERT INTO identities VALUES(?,?,?)').run(
        flow.provider,
        flow.subject,
        id,
      )
      db.exec('COMMIT')
      return id
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }
  async function handle(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; style-src 'unsafe-inline'",
    )
    const url = new URL(req.url, origin)
    const key = req.headers.cookie?.match(
      new RegExp('(?:^|; *)' + cookieName + '=([a-zA-Z0-9_-]+)'),
    )?.[1]
    const now = Date.now()
    for (const [k, f] of flows) if (f.until < now) flows.delete(k)
    for (const [k, t] of mailLimits) if (t < now) mailLimits.delete(k)
    const flow = flows.get(key)
    const page = (message, form = '') => {
      res.writeHead(form ? 200 : 400, {
        'Content-Type': 'text/html; charset=utf-8',
      })
      res.end(
        `<!doctype html><html lang="pl"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Logowanie · Dziennik Klasowy</title><style>body{margin:12vh auto;padding:20px;max-width:420px;color:#183e35;background:#faf6ed;font:17px/1.5 system-ui}h1{font-family:Georgia}button,input{padding:10px;font:inherit;margin:10px 0;max-width:95%}button{background:#183e35;color:white;border:0}a{color:#943b24}</style><h1>Dziennik Klasowy</h1><p>${message}</p>${form}<a href="${home}">Wróć do dziennika</a></html>`,
      )
    }
    const challenge = (
      message = 'Wpisz kod z wiadomości e-mail, aby potwierdzić adres dla tej metody logowania.',
    ) =>
      page(
        message,
        '<form method="post" action="/auth/confirm"><label>Kod z e-maila<br><input name="pin" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{8}" required autofocus></label><br><button>Potwierdź i zaloguj się</button></form>',
      )
    const success = (uid) => {
      const session = enter(uid, req)
      res.writeHead(303, {
        'Set-Cookie': [cookie('', 0), session],
        Location: home,
      })
      res.end()
    }
    try {
      if (
        url.pathname === '/auth/confirm' &&
        req.method === 'POST' &&
        flow?.pin &&
        req.headers.origin === origin
      ) {
        let data = ''
        for await (const part of req) {
          data += part
          if (data.length > 512) throw Error()
        }
        if (flows.get(key) !== flow || Date.now() > flow.until) throw Error()
        if (new URLSearchParams(data).get('pin') !== flow.pin) {
          if (++flow.tries < 5)
            return challenge('Nieprawidłowy kod. Spróbuj ponownie.')
          flows.delete(key)
          throw Error()
        }
        flows.delete(key)
        return success(attach(flow))
      }
      const match = url.pathname.match(
        /^\/auth\/(google|facebook)(\/callback)?$/,
      )
      if (!match || req.method !== 'GET' || !config[match[1]])
        return page('Ta metoda logowania nie jest skonfigurowana.')
      const provider = match[1],
        settings = config[provider]
      if (!match[2]) {
        if (flows.size >= 2000) throw Error()
        const state = oauth.generateRandomState(),
          redirect = origin + '/auth/' + provider + '/callback'
        const start = new URL(settings.as.authorization_endpoint)
        const current = { provider, redirect, state, until: now + 600000 }
        const params = {
          client_id: settings.client.client_id,
          redirect_uri: redirect,
          response_type: 'code',
          scope: settings.as.scope,
          state,
        }
        if (provider === 'google') {
          current.verifier = oauth.generateRandomCodeVerifier()
          current.nonce = oauth.generateRandomNonce()
          params.nonce = current.nonce
          params.code_challenge = await oauth.calculatePKCECodeChallenge(
            current.verifier,
          )
          params.code_challenge_method = 'S256'
        }
        start.search = new URLSearchParams(params)
        const ref = oauth.generateRandomState()
        flows.delete(key)
        flows.set(ref, current)
        res.writeHead(302, {
          Location: start.href,
          'Set-Cookie': cookie(ref, 600),
        })
        return res.end()
      }
      if (
        !flow ||
        flow.pin ||
        flow.provider !== provider ||
        flow.state !== url.searchParams.get('state')
      )
        throw Error()
      flows.delete(key)
      const info = await identity(settings, flow, url)
      if (typeof info.sub !== 'string' || !info.sub || info.sub.length > 255)
        throw Error()
      const linked = findIdentity.get(provider, info.sub)
      if (linked) return success(linked.uid)
      const email = normalizeEmail(info.email)
      if (!email)
        return page(
          'Dostawca nie przekazał adresu e-mail. Udostępnij adres albo zaloguj się e-mailem i hasłem.',
        )
      const expected = findEmail.get(email)?.id
      if (
        expected &&
        db
          .prepare('SELECT 1 FROM identities WHERE uid=? AND provider=?')
          .get(expected, provider)
      )
        return page(
          'Z tym adresem połączono już inny profil tego dostawcy. Użyj wcześniej połączonego profilu.',
        )
      Object.assign(flow, {
        email,
        subject: info.sub,
        expected,
        name:
          String(info.name || 'Absolwent')
            .trim()
            .slice(0, 80) || 'Absolwent',
      })
      if (info.trusted && !expected) return success(attach(flow))
      if (mailLimits.has(email))
        return page(
          'Kod został niedawno wysłany. Odczekaj minutę i rozpocznij logowanie ponownie.',
        )
      mailLimits.set(email, Date.now() + 60000)
      flow.pin = pinCode()
      flow.tries = 0
      await deliver(email, flow.pin)
      flow.until = Date.now() + 600000
      flows.set(key, flow)
      return challenge()
    } catch {
      return page(
        'Nie udało się potwierdzić logowania. Wróć do dziennika i spróbuj ponownie.',
      )
    }
  }
  return { enabled, handle }
}
