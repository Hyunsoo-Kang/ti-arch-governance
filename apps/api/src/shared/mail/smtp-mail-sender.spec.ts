import type { SendMailOptions, Transporter } from 'nodemailer'
import { describe, expect, it } from 'vitest'
import { SmtpMailSender, smtpTransportOptions } from './smtp-mail-sender.js'

const options = {
  host: 'smtp.gmail.com',
  port: 465,
  user: 'ti@example.com',
  password: 'app-pass',
  from: 'TI 거버넌스 <ti@example.com>',
}

describe('SmtpMailSender', () => {
  it('465 포트는 처음부터 TLS, 587 포트는 STARTTLS를 강제한다', () => {
    expect(smtpTransportOptions(options)).toMatchObject({ secure: true, requireTLS: false })
    expect(smtpTransportOptions({ ...options, port: 587 })).toMatchObject({ secure: false, requireTLS: true })
  })

  it('발신자·수신자·제목·본문을 그대로 보낸다', async () => {
    const sent: SendMailOptions[] = []
    const transport = {
      sendMail: (mail: SendMailOptions) => {
        sent.push(mail)
        return Promise.resolve({})
      },
    } as unknown as Transporter
    await new SmtpMailSender(options, transport).send({
      to: 'kim@example.com',
      subject: '[TI 거버넌스] 로그인 인증 코드',
      text: '인증 코드: 123456',
    })
    expect(sent).toEqual([
      {
        from: 'TI 거버넌스 <ti@example.com>',
        to: 'kim@example.com',
        subject: '[TI 거버넌스] 로그인 인증 코드',
        text: '인증 코드: 123456',
      },
    ])
  })
})
