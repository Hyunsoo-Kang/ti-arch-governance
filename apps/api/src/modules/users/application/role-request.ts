import { webLinks } from '@tig/rules'
export const ROLE_REQUEST = 'role_request'
export const userLink = (userId: string): string => webLinks.user(userId)
