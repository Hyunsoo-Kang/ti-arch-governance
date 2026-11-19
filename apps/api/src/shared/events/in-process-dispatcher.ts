import { Global, Injectable, Module } from '@nestjs/common'

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- 각 모듈이 선언 병합으로 이벤트를 추가한다
export interface DomainEventMap {}

export type DomainEventName = keyof DomainEventMap
type Handler<K extends DomainEventName> = (payload: DomainEventMap[K]) => Promise<void>

@Injectable()
export class EventBus {
  private readonly handlers = new Map<DomainEventName, Handler<DomainEventName>[]>()

  on<K extends DomainEventName>(name: K, handler: Handler<K>): void {
    const list = this.handlers.get(name) ?? []
    list.push(handler as Handler<DomainEventName>)
    this.handlers.set(name, list)
  }

  async emit<K extends DomainEventName>(name: K, payload: DomainEventMap[K]): Promise<void> {
    for (const handler of this.handlers.get(name) ?? []) await handler(payload)
  }
}

@Global()
@Module({ providers: [EventBus], exports: [EventBus] })
export class EventsModule {}
