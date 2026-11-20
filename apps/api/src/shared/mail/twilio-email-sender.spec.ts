import { describe, expect, it } from 'vitest'
import type { Fetcher } from '../http/fetcher.js'
import { parseAddress, textToHtml, TwilioEmailSender } from './twilio-email-sender.js'

const credentials = { accountSid: 'AC123', apiKeySid: 'SK456', apiKeySecret: 'secret' }

describe('TwilioEmailSender', () => {
  it('발신자 표기를 이름과 주소로 나눈다', () => {
    expect(parseAddress('TI 거버넌스 <ti@example.com>')).toEqual({
      name: 'TI 거버넌스',
      address: 'ti@example.com',
    })
    expect(parseAddress('ti@example.com')).toEqual({ address: 'ti@example.com' })
  })

  it('HTML 본문은 이스케이프하고 줄바꿈을 살린다', () => {
    expect(textToHtml('코드: <123>\n끝')).toContain('코드: &lt;123&gt;<br>끝')
  })

  it('Comms Emails API로 보내고 실패하면 Twilio 메시지를 담아 예외를 던진다', async () => {
    const calls: { url: string; init: RequestInit }[] = []
    let response = new Response(JSON.stringify({ operationId: 'op1' }), { status: 202 })
    const fetcher = ((url: string, init: RequestInit) => {
      calls.push({ url, init })
      return Promise.resolve(response)
    }) as unknown as Fetcher
    const sender = new TwilioEmailSender(credentials, 'TI 거버넌스 <ti@example.com>', fetcher)
    await sender.send({ to: 'kim@example.com', subject: '제목', text: '본문' })
    expect(calls[0]?.url).toBe('https://comms.twilio.com/v1/Emails')
    const headers = calls[0]?.init.headers as Record<string, string>
    expect(headers['authorization']).toBe(`Basic ${Buffer.from('SK456:secret').toString('base64')}`)
    expect(JSON.parse(calls[0]?.init.body as string)).toMatchObject({
      from: { name: 'TI 거버넌스', address: 'ti@example.com' },
      to: [{ address: 'kim@example.com' }],
      content: { subject: '제목', text: '본문' },
    })
    response = new Response(JSON.stringify({ message: 'Required parameter is missing or empty' }), {
      status: 400,
    })
    await expect(sender.send({ to: 'kim@example.com', subject: 's', text: 't' })).rejects.toThrow(
      /400 Required/,
    )
  })
})
