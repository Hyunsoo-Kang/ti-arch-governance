export { TaxonomyModule } from './taxonomy.module.js'
export {
  TaxonomyService,
  type TagView,
  type TermView,
  type TaxonomyScheme,
} from './application/taxonomy.service.js'
export { TagDto, TaxonomyTermDto } from './presentation/dto/taxonomy.dto.js'
export { normalizeTagName } from './domain/tag-name.js'
export {
  type RelationView,
  type ResolvedTechnology,
  TechnologyService,
  type TechnologyView,
} from './application/technology.service.js'
export { RELATION_KINDS, type RelationKind } from './domain/technology-relation.js'
export {
  TaxonomyTermDetailDto,
  TechnologyRelationDto,
  SpecFieldDto,
} from './presentation/dto/taxonomy.dto.js'
export { normalizeTechName } from './domain/technology.js'
export { SystemService, type SystemView } from './application/system.service.js'
export { SystemRefDto } from './presentation/dto/system.dto.js'
export {
  ProjectService,
  projectEtag,
  type ProjectInput,
  type ProjectRefView,
  type ProjectView,
} from './application/project.service.js'
export {
  CreateProjectDto,
  ProjectDto,
  ProjectQueryDto,
  ProjectRefDto,
  UpdateProjectDto,
} from './presentation/dto/project.dto.js'
export { PROJECT_PHASES, parseProjectKey, projectKey, type ProjectPhase } from './domain/project.js'
export { ClientService, type ClientRef, type ClientView } from './application/client.service.js'
export { ClientRefDto } from './presentation/dto/client.dto.js'
