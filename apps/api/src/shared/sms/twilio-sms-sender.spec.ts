import { describe, expect, it } from 'vitest'
import type { Fetcher } from '../http/fetcher.js'
import { TwilioSmsSender } from './twilio-sms-sender.js'

const options = { accountSid: 'AC123', apiKeySid: 'SK456', apiKeySecret: 'secret', from: '+15005550006' }

function fakeFetch(status: number, json: unknown) {
  const calls: { url: string; init: RequestInit }[] = []
  const fetcher = ((url: string, init: RequestInit) => {
    calls.push({ url, init })
    return Promise.resolve(new Response(JSON.stringify(json), { status }))
  }) as unknown as Fetcher
  return { calls, fetcher }
}

describe('TwilioSmsSender', () => {
  it('API 키로 인증해 Messages API에 보낸다', async () => {
    const { calls, fetcher } = fakeFetch(201, { sid: 'SM1' })
    await new TwilioSmsSender(options, fetcher).send({
      to: '+821012345678',
      text: '[TI 거버넌스] 인증 코드 123456',
    })
    expect(calls[0]?.url).toBe('https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json')
    const headers = calls[0]?.init.headers as Record<string, string>
    expect(headers['authorization']).toBe(`Basic ${Buffer.from('SK456:secret').toString('base64')}`)
    const body = calls[0]?.init.body as URLSearchParams
    expect(Object.fromEntries(body)).toEqual({
      To: '+821012345678',
      Body: '[TI 거버넌스] 인증 코드 123456',
      From: '+15005550006',
    })
  })

  it('메시징 서비스가 있으면 발신 번호 대신 쓴다', async () => {
    const { calls, fetcher } = fakeFetch(201, {})
    await new TwilioSmsSender({ ...options, messagingServiceSid: 'MG1' }, fetcher).send({
      to: '+821012345678',
      text: 'x',
    })
    const body = calls[0]?.init.body as URLSearchParams
    expect(body.get('MessagingServiceSid')).toBe('MG1')
    expect(body.get('From')).toBeNull()
  })

  it('실패하면 Twilio 오류 코드를 담아 예외를 던진다', async () => {
    const { fetcher } = fakeFetch(400, { code: 21608, message: 'unverified' })
    await expect(
      new TwilioSmsSender(options, fetcher).send({ to: '+821012345678', text: 'x' }),
    ).rejects.toThrow(/21608/)
  })
})
