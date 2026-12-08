import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Markdown } from './markdown'

const html = (source: string) => renderToStaticMarkup(<Markdown source={source} />)

describe('안전한 마크다운 (FR-007)', () => {
  it('제목·목록·강조·표·코드를 그린다', () => {
    const out = html('## 제목\n\n- **하나**\n- `코드`\n\n| a | b |\n| - | - |\n| 1 | 2 |')
    expect(out).toContain('<h2>제목</h2>')
    expect(out).toContain('<strong>하나</strong>')
    expect(out).toContain('<code>코드</code>')
    expect(out).toContain('<table>')
  })

  it('물결표 하나는 범위로 두고, 두 개만 취소선으로 그린다', () => {
    expect(html('RHEL 5.6~6.x, Windows 2008~2012')).not.toContain('<del>')
    expect(html('~~지운 말~~')).toContain('<del>지운 말</del>')
  })

  it('raw HTML과 스크립트는 그리지 않는다', () => {
    const out = html('안녕 <script>alert(1)</script> <b onclick="x()">굵게</b>')
    expect(out).not.toContain('<script')
    expect(out).not.toContain('onclick')
    expect(out).not.toContain('<b')
  })

  it('javascript: 링크는 링크가 아닌 글자로 남긴다', () => {
    const out = html('[눌러](javascript:alert(1))')
    expect(out).not.toContain('javascript:')
    expect(out).toContain('눌러')
  })

  it('외부 링크는 새 창과 noopener를 붙인다', () => {
    expect(html('[문서](https://example.com)')).toContain('rel="noopener noreferrer"')
  })

  it('이미지는 불러오지 않고 링크로 바꾼다', () => {
    const out = html('![도식](https://evil.example/tracker.png)')
    expect(out).not.toContain('<img')
    expect(out).toContain('href="https://evil.example/tracker.png"')
    expect(out).toContain('도식')
  })
})
