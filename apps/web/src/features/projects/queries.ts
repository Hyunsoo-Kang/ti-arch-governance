'use client'

import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import type { paths, Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { OPTIONS_STALE_MS } from './project-limits'

export type ProjectListQuery = NonNullable<paths['/api/v1/projects']['get']['parameters']['query']>
export type MemberRole = 'lead' | 'pm'
type DivisionCode = Schemas['DivisionCode']

export const projectKeys = {
  list: (query: ProjectListQuery) => ['projects', query] as const,
  memberCandidates: (division: DivisionCode | undefined, role: MemberRole) =>
    ['project-member-candidates', division, role] as const,
  reviewGates: () => ['review-gates'] as const,
}

export function useProjectList(query: ProjectListQuery) {
  return useQuery({
    queryKey: projectKeys.list(query),
    placeholderData: keepPreviousData,
    queryFn: () => unwrap(api.GET('/api/v1/projects', { params: { query } })),
  })
}

export function useMemberCandidates(division: DivisionCode | undefined, role: MemberRole) {
  return useQuery({
    queryKey: projectKeys.memberCandidates(division, role),
    enabled: division !== undefined,
    staleTime: OPTIONS_STALE_MS,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/projects/member-candidates', {
          params: { query: { division: division ?? 'FIN', role } },
        }),
      ),
  })
}

export function useReviewGates() {
  return useQuery({
    queryKey: projectKeys.reviewGates(),
    staleTime: OPTIONS_STALE_MS,
    queryFn: () => unwrap(api.GET('/api/v1/review-gates')),
  })
}

export type ProjectFields = Omit<Schemas['CreateProjectDto'], 'divisionCode'>

export function useSaveProject(project: Schemas['ProjectDto'] | undefined) {
  return useMutation({
    mutationFn: ({ fields, divisionCode }: { fields: ProjectFields; divisionCode: DivisionCode }) =>
      project
        ? unwrap(
            api.PATCH('/api/v1/projects/{id}', {
              params: { path: { id: project.id }, header: { 'If-Match': project.etag } },
              body: fields,
            }),
          )
        : unwrap(api.POST('/api/v1/projects', { body: { ...fields, divisionCode } })),
  })
}
