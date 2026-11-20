import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { appLogger, configureApp, mountDocs } from './app.factory.js'
import { AppModule } from './app.module.js'

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: appLogger(), bufferLogs: true })
  configureApp(app)
  mountDocs(app, { requireSession: process.env['NODE_ENV'] === 'production' })
  app.enableShutdownHooks()
  await app.listen(process.env['PORT'] ?? 4000)
}

void bootstrap()
