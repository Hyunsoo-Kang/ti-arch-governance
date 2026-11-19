import 'reflect-metadata'
import { createApp } from './app.factory'

async function bootstrap(): Promise<void> {
  const app = await createApp()
  app.enableShutdownHooks()
  await app.listen(process.env['PORT'] ?? 4000)
}

void bootstrap()
