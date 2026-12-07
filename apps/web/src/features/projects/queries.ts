'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { paths, Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { sharedKeys } from '@/shared/lib/query/shared-queries'
import { OPTIONS_STALE_MS } from './project-limits'

export type ProjectListQuery = NonNullable<paths['/api/v1/projects']['get']['parameters']['query']>
export type MemberRole = paths['/api/v1/projects/member-candidates']['get']['parameters']['query']['role']
type DivisionCode = Schemas['DivisionCode']

export const projectKeys = {
  lists: () => ['projects'] as const,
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

/** 새 프로젝트에 붙일 다음 코드(부문-연도-일련번호). 매번 새로 받는다 — 그새 다른 사람이 번호를 썼을 수 있으니 */
export const nextProjectCodeQuery = (division: DivisionCode) => ({
  queryKey: ['project-next-code', division] as const,
  staleTime: 0,
  queryFn: () =>
    unwrap(api.GET('/api/v1/projects/next-code', { params: { query: { division } } })).then((r) => r.code),
})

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

export function useSetProjectStatus(project: Schemas['ProjectDto']) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (status: Schemas['ProjectStatus']) =>
      unwrap(
        api.PATCH('/api/v1/projects/{id}', {
          params: { path: { id: project.id }, header: { 'If-Match': project.etag } },
          body: { status },
        }),
      ),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: projectKeys.lists() }),
        client.invalidateQueries({ queryKey: sharedKeys.activeProjects() }),
        client.invalidateQueries({ queryKey: sharedKeys.allProjects() }),
      ]),
  })
}
