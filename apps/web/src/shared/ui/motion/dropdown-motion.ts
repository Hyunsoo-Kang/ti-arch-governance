import { type Spring, spring } from './spring'

/**
 * SpringDropdown의 스프링 묶음. 선택지 수가 바뀌어도(예: 메뉴를 연 뒤 선택지가 도착) 같은 묶음을 이어 쓰므로,
 * 열린 메뉴가 높이 0인 새 스프링으로 갈아끼워져 접힌 채(visibility:hidden) 남지 않는다.
 */
export class DropdownMotion {
  readonly height = spring(0, 300, 23)
  readonly chevron = spring(0, 300, 18)
  readonly press = spring(1, 500, 18)
  readonly top: Spring
  readonly bottom: Spring
  readonly glow = spring(0, 400, 32)
  readonly rows: Spring[] = []
  opened = false

  constructor(pad: number, row: number, count = 0) {
    this.top = spring(pad, 620, 36)
    this.bottom = spring(pad + row, 620, 36)
    this.fit(count, 0)
  }

  get all(): Spring[] {
    return [this.height, this.chevron, this.press, this.top, this.bottom, this.glow, ...this.rows]
  }

  /** 선택지 수·메뉴 높이에 맞춘다. 열려 있으면 새 높이로 펼치고 새 줄도 나타나게 한다 */
  fit(count: number, menuHeight: number): void {
    while (this.rows.length < count) this.rows.push(spring(0, 300, 24).to(this.opened ? 1 : 0))
    this.rows.length = count
    if (this.opened) this.height.to(menuHeight)
  }

  /** 여닫기 목표만 정한다(줄이 차례로 나타나는 지연은 화면이 맡는다) */
  toggle(next: boolean, menuHeight: number): void {
    this.opened = next
    this.height.to(next ? menuHeight : 0)
    this.chevron.to(next ? 1 : 0)
  }
}
