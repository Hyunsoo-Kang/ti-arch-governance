export declare const TITLE_MAX: 120
export declare const REASON_MIN: 10
export declare const REASON_MAX: 2000
export declare const ITEM_BODY_MAX: 5000
export declare const DOCUMENT_TEXT_MAX: 10000
export declare const REVIEW_SUMMARY_MAX: 20000
export declare const TECHNOLOGIES_MAX: 30
export declare const ADR_OPTIONS_MAX: 10
export declare const GROUNDS_MAX: 30
export declare const LINK_NAME_MAX: 80
export declare const LINK_URL_MAX: 500
export declare const EVIDENCE_URL_PATTERN: RegExp
export declare function isEvidenceUrl(url: string): boolean
export declare const TERM_LABEL_MAX: 50
export declare const TERM_CODE_MAX: 40
export declare const BASELINE_ITEM_DESCRIPTION_MAX: 2000
export declare function isAdrGroundShape(code: string, hasItem: boolean): boolean
export declare const ADR_LINES_MAX: 20
export declare const ADR_LINE_MAX: 500
export declare const EVIDENCE_LINKS_MAX: 5
export declare const EVIDENCE_CITATIONS_MAX: 5
export declare const REMOVE_REASON_MIN: 5
export declare const REMOVE_REASON_MAX: 500
export declare const SYSTEM_NAME_MAX: 80
export declare const TECH_NAME_MAX: 120
export declare const COMMENT_BODY_MAX: 4000
export declare const AI_REQUIREMENT_MAX: 30000
export declare const TEMPLATE_ITEMS_MAX: 50
export declare const TEMPLATE_STAGES_MAX: 5
/** 두 달력 날짜(YYYY-MM-DD) 사이 일수: to − from */
export declare function daysBetween(from: string, to: string): number

export type ArtifactType = 'PRN' | 'BSL' | 'ADR' | 'REV' | 'CMP'
export declare const ARTIFACT_SECTIONS: Readonly<Record<ArtifactType, string>>
export declare const webLinks: {
  readonly artifact: (type: ArtifactType, code: string) => string
  readonly finding: (reviewCode: string, no: number) => string
  readonly action: (assessmentCode: string, no: number) => string
  readonly advisor: (requestId: string) => string
  readonly user: (userId: string) => string
  readonly complianceTemplate: (templateId: string) => string
  readonly reviewGate: (gateId: string) => string
}
