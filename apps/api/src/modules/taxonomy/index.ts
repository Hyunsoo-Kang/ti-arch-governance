export { TaxonomyModule } from './taxonomy.module.js'
export {
  TaxonomyService,
  type TagView,
  type TermView,
  type TaxonomyScheme,
} from './application/taxonomy.service.js'
export { TagDto, TaxonomyTermDto } from './presentation/dto/taxonomy.dto.js'
export { normalizeTagName } from './domain/tag-name.js'
export { TechnologyService, type TechnologyView } from './application/technology.service.js'
export { normalizeTechName } from './domain/technology.js'
