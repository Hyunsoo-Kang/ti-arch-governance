import type { SmsMessage } from '../sms-sender.port.js'

const PURPOSE_LABEL = { signup: '가입', login: '로그인' } as const

export function verificationCodeSms(
  to: string,
  code: string,
  purpose: keyof typeof PURPOSE_LABEL,
): SmsMessage {
  return {
    to,
    text: `[TI 거버넌스] ${PURPOSE_LABEL[purpose]} 인증 코드 ${code} (10분간 유효, 요청한 브라우저에서 입력)`,
  }
}
