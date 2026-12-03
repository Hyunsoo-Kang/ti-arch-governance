export const advisorRoutes = {
  list: () => '/advisor',
  create: () => '/advisor/new',
  request: (id: string) => `/advisor/${id}`,
  attachmentDownload: (id: string) => `/api/v1/advisor/attachments/${id}/download`,
} as const
