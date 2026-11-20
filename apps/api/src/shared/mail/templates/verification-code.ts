import type { MailMessage } from '../mail-sender.port.js'

const PURPOSE_LABEL = { signup: '가입', login: '로그인' } as const

export function verificationCodeMail(
  to: string,
  code: string,
  purpose: keyof typeof PURPOSE_LABEL,
): MailMessage {
  const label = PURPOSE_LABEL[purpose]
  return {
    to,
    subject: `[TI 거버넌스] ${label} 인증 코드 ${code}`,
    text: [
      `TI 아키텍처 거버넌스 ${label} 인증 코드입니다.`,
      '',
      `인증 코드: ${code}`,
      '',
      '이 코드는 10분 동안 한 번만 쓸 수 있고, 코드를 요청한 브라우저에서만 입력할 수 있습니다.',
      '직접 요청하지 않았다면 이 메일을 무시해 주세요.',
    ].join('\n'),
  }
}
