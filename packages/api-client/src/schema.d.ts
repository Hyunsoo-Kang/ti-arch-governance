export interface paths {
    "/api/v1/audit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Audit_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/inbox/work-items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Inbox_workItems"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/inbox/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Inbox_notifications"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/inbox/notifications/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Inbox_read"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Me_me"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Me_preferences"];
        trace?: never;
    };
    "/api/v1/org": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Divisions_org"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/divisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Divisions_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/users": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Users_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/users/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Users_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Users_status"];
        trace?: never;
    };
    "/api/v1/users/{userId}/roles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Users_grant"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/users/{userId}/roles/{assignmentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["Users_revoke"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/signup/email-code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Auth_signupEmailCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/signup/sms-code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Auth_signupSmsCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/signup/check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Auth_signupCheck"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/signup/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Auth_signupVerify"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login/code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Auth_loginCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Auth_loginVerify"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Auth_logout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/emergency-codes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["EmergencyCodes_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Artifacts_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Artifacts_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts/{code}/versions/{versionNo}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Artifacts_version"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts/{code}/source": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Artifacts_source"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts/{code}/source-ack": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Artifacts_sourceAck"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts/{code}/links": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Artifacts_links"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts/{code}/metadata": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Artifacts_metadata"];
        trace?: never;
    };
    "/api/v1/artifacts/{code}/deprecate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Artifacts_deprecate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts/{code}/versions/{versionNo}/comments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Comments_list"];
        put?: never;
        post: operations["Comments_add"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts/{code}/comments/{commentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["Comments_remove"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/artifacts/{code}/comments/{commentId}/resolution": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["Comments_resolve"];
        post?: never;
        delete: operations["Comments_reopen"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/taxonomy/terms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Taxonomy_terms"];
        put?: never;
        post: operations["Taxonomy_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/taxonomy/terms/{termId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["Taxonomy_remove"];
        options?: never;
        head?: never;
        patch: operations["Taxonomy_update"];
        trace?: never;
    };
    "/api/v1/tags/suggest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Taxonomy_suggest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/technologies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Technology_search"];
        put?: never;
        post: operations["Technology_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/technologies/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Technology_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Technology_update"];
        trace?: never;
    };
    "/api/v1/technologies/{id}/merge": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Technology_merge"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/technologies/{id}/relations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Technology_addRelation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/technologies/{id}/relations/{relationId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["Technology_removeRelation"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/systems": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["System_search"];
        put?: never;
        post: operations["System_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/systems/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["System_update"];
        trace?: never;
    };
    "/api/v1/systems/{id}/merge": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["System_merge"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Client_list"];
        put?: never;
        post: operations["Client_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Client_update"];
        trace?: never;
    };
    "/api/v1/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Search_find"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/tech-intel/run": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["TechIntel_run"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/technologies/{id}/intel-source": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["TechIntel_setSource"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/systems/{id}/stack": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["SystemStack_get"];
        put: operations["SystemStack_save"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/stack-usage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["StackUsage_usage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients/{id}/solutions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ClientSolutions_list"];
        put?: never;
        post: operations["ClientSolutions_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients/{id}/solutions/suggest-systems": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ClientSolutions_suggest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients/{id}/solutions/{solutionId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["ClientSolutions_update"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients/{id}/solutions/{solutionId}/retire": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ClientSolutions_retire"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/clients/{id}/solutions/{solutionId}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ClientSolutions_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/radar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Radar_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/exports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Radar_export"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Baselines_list"];
        put?: never;
        post: operations["Baselines_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Baselines_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/copies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Baselines_copy"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/versions/{versionNo}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Baselines_version"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Baselines_saveDraft"];
        trace?: never;
    };
    "/api/v1/baselines/{code}/versions/{versionNo}/grounds-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Baselines_groundsCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/versions/{versionNo}/base-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Baselines_baseCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/versions/{versionNo}/reviewer-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Baselines_reviewerCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/versions/{versionNo}/review-request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Baselines_requestReview"];
        delete: operations["Baselines_withdraw"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/versions/{versionNo}/review-request/reviewers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Baselines_addReviewers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/versions/{versionNo}/review-request/reviewers/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["Baselines_removeReviewer"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/versions/{versionNo}/decisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Baselines_decide"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/revisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Baselines_revise"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/deprecation-request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Baselines_deprecate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/baselines/{code}/versions/{versionNo}/needs-review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["Baselines_clearNeedsReview"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminAi_status"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/ai/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminAi_view"];
        put: operations["AdminAi_update"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/admin/ai/metrics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminAi_summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Advisor_list"];
        put?: never;
        post: operations["Advisor_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/findings/{seq}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Advisor_resolve"];
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Advisor_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/scope": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Advisor_scope"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Advisor_cancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/regenerate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Advisor_regenerate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/adr-draft-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Advisor_preview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/adr-draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Advisor_createAdr"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/applications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Advisor_apply"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/feedback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["Advisor_feedback"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/follow-up": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Advisor_followUp"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/trace": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Advisor_trace"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/drafts/{code}/v/{versionNo}/provenance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdvisorDrafts_provenance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/drafts/{code}/v/{versionNo}/last-check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdvisorDrafts_lastCheck"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/principles/{code}/versions/{versionNo}/response-draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdvisorJudgments_responseDraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/scores": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdvisorJudgments_scores"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/compliance/assessments/{code}/versions/{versionNo}/prejudgment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdvisorJudgments_latest"];
        put?: never;
        post: operations["AdvisorJudgments_run"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/samples": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdvisorInsights_samples"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/knowledge-gaps": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdvisorInsights_knowledgeGaps"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/attachments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Attachments_issue"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/attachments/{id}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Attachments_confirm"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/attachments/{id}/download": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Attachments_download"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/turns": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Chat_ask"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/turns/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Chat_turn"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/turns/{id}/stop": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Chat_stop"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/turns/{id}/feedback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["Chat_feedback"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/conversations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Chat_conversations"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/conversations/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Chat_conversation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/conversations/{id}/archive": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Chat_archive"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/chat/context": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Chat_context"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/decisions/{key}/adr-draft-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Proposal_adrPreview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/decisions/{key}/adr-draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Proposal_createAdr"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Proposal_view"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/items/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["Proposal_updateItem"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/apply-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Proposal_applyPreview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/apply": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Proposal_apply"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/suggest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Proposal_suggest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/releases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Proposal_releases"];
        put?: never;
        post: operations["Proposal_release"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/compare": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Proposal_compare"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/sections/{key}/rewrite": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Proposal_rewrite"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/advisor/requests/{id}/proposal/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Proposal_export"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/outline": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectOutline_view"];
        put: operations["ProjectOutline_save"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/outline/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ProjectOutline_startDraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/outline/draft/{draftId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["ProjectOutline_discardDraft"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/outline/contents/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ProjectOutline_startContents"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/outline/contents/{rowId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["ProjectOutline_saveContent"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/outline/contents/{rowId}/undo": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ProjectOutline_undoContent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/outline/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectOutline_export"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project-proposals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProposalShelf_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/templates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceTemplates_list"];
        put?: never;
        post: operations["ComplianceTemplates_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/templates/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceTemplates_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ComplianceTemplates_update"];
        trace?: never;
    };
    "/api/v1/compliance/templates/{id}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceTemplates_publish"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/templates/{id}/approval-line": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceTemplates_publishLine"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/campaigns": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceCampaigns_list"];
        put?: never;
        post: operations["ComplianceCampaigns_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assignee-options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceCampaigns_assigneeOptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/campaigns/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceCampaigns_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ComplianceCampaigns_update"];
        trace?: never;
    };
    "/api/v1/compliance/campaigns/{id}/target-options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceCampaigns_targetOptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/campaigns/{id}/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceCampaigns_start"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/campaigns/{id}/targets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceCampaigns_addTargets"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/campaigns/{id}/close": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceCampaigns_close"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceAssessments_list"];
        put?: never;
        post: operations["ComplianceAssessments_createAdhoc"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceAssessments_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/assignees": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ComplianceAssessments_reassign"];
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceAssessments_version"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}/self-check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ComplianceAssessments_saveSelfCheck"];
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}/self-check/submission": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceAssessments_submit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}/self-check/return": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceAssessments_returnSelfCheck"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}/judgment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ComplianceAssessments_saveJudgment"];
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}/evidence-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceAssessments_evidenceCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/readiness": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceAssessments_readiness"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}/stage-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceAssessments_stageCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}/review-request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceAssessments_request"];
        delete: operations["ComplianceAssessments_withdraw"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}/stages/{order}/reviewer": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["ComplianceAssessments_replaceReviewer"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/versions/{versionNo}/decisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceAssessments_decide"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/compare": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceAssessments_compare"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceAssessments_export"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/revision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceAssessments_revise"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/discard": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceAssessments_discard"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/review-completion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceAssessments_reviewCompletion"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/actions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceActions_list"];
        put?: never;
        post: operations["ComplianceActions_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/actions/{no}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceActions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ComplianceActions_update"];
        trace?: never;
    };
    "/api/v1/compliance/assessments/{code}/actions/{no}/transitions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ComplianceActions_transition"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/dashboard": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceDashboard_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/grounds/{code}/judgments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceDashboard_grounds"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/systems/{systemId}/compliance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceDashboard_system"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/compliance/campaigns/{id}/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ComplianceDashboard_summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_list"];
        put?: never;
        post: operations["Adrs_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/copies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_copy"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/exports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_export"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/timeline": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_timeline"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/graph": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_graph"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/technology-decision-counts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_technologyDecisionCounts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/technologies/{id}/decisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_technologyDecisions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/versions/{versionNo}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_version"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Adrs_saveDraft"];
        trace?: never;
    };
    "/api/v1/adrs/{code}/takeover": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_takeover"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/proposal-return": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_returnProposal"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/supersede-draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_supersedeDraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/versions/{versionNo}/grounds-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_groundsCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/versions/{versionNo}/supersede-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_supersedeCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/versions/{versionNo}/reviewer-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Adrs_reviewerCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/versions/{versionNo}/review-request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_requestReview"];
        delete: operations["Adrs_withdraw"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/versions/{versionNo}/review-request/reviewers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_addReviewers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/versions/{versionNo}/review-request/reviewers/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["Adrs_removeReviewer"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/versions/{versionNo}/decisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_decide"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/revisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_revise"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/deprecation-request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Adrs_deprecate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/{code}/versions/{versionNo}/needs-review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["Adrs_clearNeedsReview"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/bulk-imports/uploads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdrImport_reserve"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/bulk-imports/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdrImport_preview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/adrs/bulk-imports/{importId}/commit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdrImport_commit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_list"];
        put?: never;
        post: operations["Reviews_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/ground-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_groundCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/versions/{versionNo}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_version"];
        put: operations["Reviews_save"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/readiness": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_readinessOf"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/versions/{versionNo}/stage-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_stageCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/versions/{versionNo}/review-request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Reviews_request"];
        delete: operations["Reviews_withdraw"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/versions/{versionNo}/stages/{order}/reviewer": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["Reviews_replace"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/versions/{versionNo}/decisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Reviews_decide"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/revision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Reviews_revise"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/discard": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Reviews_discard"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/review-completion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Reviews_complete"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/compare": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_compare"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Reviews_export"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/findings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_findingsOf"];
        put?: never;
        post: operations["Reviews_addFinding"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/finding-assignees": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_findingAssignees"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/reviews/{code}/findings/{no}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Reviews_updateFinding"];
        trace?: never;
    };
    "/api/v1/reviews/{code}/findings/{no}/transitions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Reviews_transition"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/systems/{systemId}/review-cycles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_cyclesOf"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/review-cycles/{cycleId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Reviews_updateCycle"];
        trace?: never;
    };
    "/api/v1/review-cycles/{cycleId}/gates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Reviews_gates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/review-gates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Gates_list"];
        put?: never;
        post: operations["Gates_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/review-gates/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["Gates_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/review-gates/{gateId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Gates_update"];
        trace?: never;
    };
    "/api/v1/review-gates/{gateId}/checklist": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Gates_checklist"];
        put?: never;
        post: operations["Gates_publishChecklist"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/review-gates/{gateId}/approval-line": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Gates_line"];
        put?: never;
        post: operations["Gates_publishLine"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/catalog": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Catalog_read"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/catalog/moves": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Catalog_move"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/exports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Catalog_export"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Principles_list"];
        put?: never;
        post: operations["Principles_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Principles_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/{code}/copies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Principles_copy"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/{code}/versions/{versionNo}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Principles_version"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Principles_saveDraft"];
        trace?: never;
    };
    "/api/v1/principles/{code}/versions/{versionNo}/reviewer-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Principles_candidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/{code}/versions/{versionNo}/review-request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Principles_requestReview"];
        delete: operations["Principles_withdraw"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/{code}/versions/{versionNo}/review-request/reviewers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Principles_addReviewers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/{code}/versions/{versionNo}/review-request/reviewers/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["Principles_removeReviewer"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/{code}/versions/{versionNo}/decisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Principles_decide"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/{code}/revisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Principles_revise"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/principles/{code}/deprecation-request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Principles_deprecate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Project_list"];
        put?: never;
        post: operations["Project_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/next-code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Project_nextCode"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/member-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Project_candidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Project_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["Project_update"];
        trace?: never;
    };
    "/api/v1/projects/{id}/overview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Project_overview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/documents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectDocuments_list"];
        put?: never;
        post: operations["ProjectDocuments_issue"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/documents/{documentId}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ProjectDocuments_confirm"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/documents/{documentId}/download": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectDocuments_download"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/projects/{id}/documents/{documentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["ProjectDocuments_archive"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Health_health"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        AuditActorDto: {
            /** Format: uuid */
            id: string;
            name: string;
            /** @description false면 "비활성 사용자"로 표시 */
            active: boolean;
        };
        AuditEntryDto: {
            id: string;
            /** Format: date-time */
            occurredAt: string;
            actor: components["schemas"]["AuditActorDto"] | null;
            actorEmail: string | null;
            /** @example role.granted */
            action: string;
            /** @example user */
            targetType: string;
            targetId: string | null;
            before: Record<string, never> | null;
            after: Record<string, never> | null;
            traceId: string;
        };
        AuditPageDto: {
            items: components["schemas"]["AuditEntryDto"][];
            nextCursor: string | null;
            /** @description 조건에 맞는 전체 건수(커서와 무관) */
            total: number;
            /** @description 페이지 번호. 커서로 조회하면 1 */
            page: number;
        };
        FieldErrorDto: {
            field: string;
            message: string;
        };
        ProblemDto: {
            /** @example /problems/validation */
            type: string;
            title: string;
            status: number;
            detail?: string;
            traceId: string;
            errors?: components["schemas"]["FieldErrorDto"][];
        };
        /** @enum {string} */
        DivisionCode: "COMMON" | "FIN" | "AIR" | "LOG" | "MOB";
        WorkItemDto: {
            /** Format: uuid */
            id: string;
            /** @example needs_review */
            kind: string;
            reason: string;
            /** @description 원천 산출물 인용 */
            source: string | null;
            /** @description 앱 내부 이동 경로 */
            link: string | null;
            /** Format: date-time */
            dueAt: string | null;
            /** Format: date-time */
            doneAt: string | null;
            /** Format: date-time */
            createdAt: string;
        };
        WorkItemPageDto: {
            items: components["schemas"]["WorkItemDto"][];
            nextCursor: string | null;
        };
        NotificationDto: {
            /** Format: uuid */
            id: string;
            kind: string;
            title: string;
            link: string;
            /** Format: date-time */
            readAt: string | null;
            /** Format: date-time */
            createdAt: string;
        };
        NotificationPageDto: {
            items: components["schemas"]["NotificationDto"][];
            unreadCount: number;
            nextCursor: string | null;
        };
        MarkReadDto: {
            ids?: string[];
            all?: boolean;
        };
        /** @enum {string} */
        UserStatus: "active" | "inactive";
        OrgUnitRefDto: {
            /** @example DIT */
            code: string;
            /** @example DX컨설팅담당 */
            name: string;
        };
        TeamRefDto: {
            /** @example DTI */
            code: string;
            /** @example TI팀 */
            name: string;
            orgUnit: components["schemas"]["OrgUnitRefDto"];
        };
        /** @enum {string} */
        Role: "admin" | "architect" | "common_dev" | "delivery" | "sales" | "auditor";
        DivisionDto: {
            /** Format: uuid */
            id: string;
            code: components["schemas"]["DivisionCode"];
            name: string;
        };
        RoleAssignmentDto: {
            /** Format: uuid */
            id: string;
            role: components["schemas"]["Role"];
            /** @enum {string|null} */
            architectArea: "AA" | "TA" | "DA" | null;
            division: components["schemas"]["DivisionDto"] | null;
            /** Format: date-time */
            grantedAt: string;
        };
        /** @enum {string} */
        Theme: "light" | "dark" | "system";
        MeDto: {
            /** Format: uuid */
            id: string;
            email: string;
            name: string;
            status: components["schemas"]["UserStatus"];
            jobTitle: string | null;
            /**
             * @description 가운데를 가린 휴대폰 번호
             * @example 010-****-1234
             */
            phone: string;
            team: components["schemas"]["TeamRefDto"];
            unassigned: boolean;
            roles: components["schemas"]["RoleAssignmentDto"][];
            theme: components["schemas"]["Theme"];
            /** @description 메뉴 표시용 요약. 권한 판정은 서버가 한다 */
            permissions: string[];
        };
        PreferencesDto: {
            theme: components["schemas"]["Theme"];
        };
        OrgTeamDto: {
            /** @example DTI */
            code: string;
            /** @example TI팀 */
            name: string;
        };
        OrgUnitDto: {
            /** @example DIT */
            code: string;
            /** @example DX컨설팅담당 */
            name: string;
            teams: components["schemas"]["OrgTeamDto"][];
        };
        UserDetailDto: {
            /** Format: uuid */
            id: string;
            email: string;
            name: string;
            status: components["schemas"]["UserStatus"];
            jobTitle: string | null;
            /**
             * @description 가운데를 가린 휴대폰 번호
             * @example 010-****-1234
             */
            phone: string;
            team: components["schemas"]["TeamRefDto"];
            unassigned: boolean;
            roles: components["schemas"]["RoleAssignmentDto"][];
        };
        UserPageDto: {
            items: components["schemas"]["UserDetailDto"][];
            /** @description 조건에 맞는 전체 사용자 수 */
            total: number;
            page: number;
            limit: number;
        };
        UserStatusDto: {
            status: components["schemas"]["UserStatus"];
        };
        /**
         * @description architect만 필수
         * @enum {string}
         */
        ArchitectArea: "AA" | "TA" | "DA";
        RoleGrantDto: {
            role: components["schemas"]["Role"];
            /** @description architect만 필수 */
            architectArea?: components["schemas"]["ArchitectArea"];
            /** @description admin·auditor는 생략, 나머지는 필수 */
            divisionCode?: components["schemas"]["DivisionCode"];
        };
        EmailRequestDto: {
            /** Format: email */
            email: string;
        };
        CodeSentDto: {
            /**
             * @description 코드를 보낸 곳(휴대폰은 가운데 가림)
             * @example 010-****-5678
             */
            sentTo: string;
            /**
             * @description 코드를 보낸 수단
             * @enum {string}
             */
            channel: "email" | "sms";
            /** @description 실제로 보내지 않고 아무 6자리나 받는 모의 발송(MVP 문자) */
            simulated: boolean;
        };
        SignupSmsCodeRequestDto: {
            /** Format: email */
            email: string;
            /**
             * @description 휴대폰 번호
             * @example 010-1234-5678
             */
            phone: string;
        };
        /** @enum {string} */
        CodeChannel: "email" | "sms";
        SignupCheckDto: {
            /** Format: email */
            email: string;
            channel: components["schemas"]["CodeChannel"];
            code: string;
        };
        SignupVerifyDto: {
            /** Format: email */
            email: string;
            /** @description 이메일로 받은 코드 */
            emailCode: string;
            /** @description 문자로 받은 코드 */
            smsCode: string;
            name: string;
            /** @description 소속 팀 코드(GET /org) */
            teamCode: string;
            /** @description 선택 항목 */
            jobTitle?: string;
        };
        VerifyRequestDto: {
            /** Format: email */
            email: string;
            code: string;
        };
        /** @enum {string} */
        CodePurpose: "signup" | "login";
        EmergencyCodeDto: {
            code: string;
            /** Format: date-time */
            expiresAt: string;
            purpose: components["schemas"]["CodePurpose"];
        };
        /** @enum {string} */
        ArtifactType: "PRN" | "BSL" | "ADR" | "REV" | "CMP";
        /** @enum {string} */
        VersionStatus: "draft" | "in_review" | "approved" | "rejected" | "waived" | "superseded" | "deprecated";
        ArtifactClientRefDto: {
            /** Format: uuid */
            id: string;
            /** @example 삼성생명 */
            name: string;
        };
        /** @enum {string} */
        TaxonomyScheme: "architect_area" | "tech_category";
        TaxonomyTermDto: {
            /** Format: uuid */
            id: string;
            scheme: components["schemas"]["TaxonomyScheme"];
            /** @example cloud */
            code: string;
            /** @example 클라우드 */
            label: string;
            active: boolean;
            /** @description 이 분류가 붙은 산출물 수(목록 조회에서만) */
            usage?: number;
        };
        TagDto: {
            /** Format: uuid */
            id: string;
            /** @example kafka */
            name: string;
        };
        /** @enum {string} */
        ProjectStatus: "active" | "closed";
        ProjectRefDto: {
            /** Format: uuid */
            id: string;
            /** @example NGB */
            code: string;
            /** @example 차세대 정산 */
            name: string;
            division: components["schemas"]["DivisionCode"];
            status: components["schemas"]["ProjectStatus"];
        };
        ArtifactSummaryDto: {
            /** @example PRN-AA-0007 */
            code: string;
            type: components["schemas"]["ArtifactType"];
            /** @enum {string|null} */
            architectArea: "AA" | "TA" | "DA" | null;
            divisions: components["schemas"]["DivisionDto"][];
            /** @description 고객사 범위면 그 고객사(053) */
            clients: components["schemas"]["ArtifactClientRefDto"][];
            terms: components["schemas"]["TaxonomyTermDto"][];
            tags: components["schemas"]["TagDto"][];
            /** @description 볼 수 있는 가장 최신 버전의 제목 */
            title: string;
            status: components["schemas"]["VersionStatus"];
            needsReview: boolean;
            latestVersionNo: number;
            approvedVersionNo: number | null;
            project: components["schemas"]["ProjectRefDto"] | null;
            /** Format: date-time */
            updatedAt: string;
        };
        ArtifactPageDto: {
            items: components["schemas"]["ArtifactSummaryDto"][];
            nextCursor: string | null;
        };
        UserRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
            /** @description false면 "비활성 사용자"로 표시 */
            active: boolean;
        };
        ArtifactVersionItemDto: {
            versionNo: number;
            status: components["schemas"]["VersionStatus"];
            needsReview: boolean;
            title: string;
            /** Format: date-time */
            approvedAt: string | null;
        };
        ArtifactDetailDto: {
            /** @example PRN-AA-0007 */
            code: string;
            type: components["schemas"]["ArtifactType"];
            /** @enum {string|null} */
            architectArea: "AA" | "TA" | "DA" | null;
            divisions: components["schemas"]["DivisionDto"][];
            author: components["schemas"]["UserRefDto"];
            owner: components["schemas"]["UserRefDto"];
            /** @enum {string} */
            lifecycle: "active" | "deprecated";
            latestVersionNo: number;
            approvedVersionNo: number | null;
            versions: components["schemas"]["ArtifactVersionItemDto"][];
            terms: components["schemas"]["TaxonomyTermDto"][];
            tags: components["schemas"]["TagDto"][];
            project: components["schemas"]["ProjectRefDto"] | null;
            /** @description 이전 부문 본인 작성 문서 등 수정할 수 없는 상태 */
            readOnly: boolean;
            etag: string;
        };
        ArtifactVersionDto: {
            code: string;
            versionNo: number;
            /** @example PRN-AA-0007@v3 */
            citation: string;
            status: components["schemas"]["VersionStatus"];
            /** @description 상위 산출물 개정으로 붙는 표시. 상태가 아니다 */
            needsReview: boolean;
            title: string;
            summary: string;
            body: Record<string, never>;
            bodySchema: string;
            approvedBy: components["schemas"]["UserRefDto"] | null;
            /** Format: date-time */
            approvedAt: string | null;
            /** @description 대체한 버전 인용 */
            supersedes: string | null;
            /** Format: date-time */
            createdAt: string;
        };
        ArtifactSourceDto: {
            /** @example PRN-TA-0003 */
            code: string;
            type: components["schemas"]["ArtifactType"];
            /** @description 원본을 볼 수 없으면 null */
            title: string | null;
            /** @description 복사한 원본 판 */
            copiedVersionNo: number;
            /** @description 담당자가 확인한 원본 판 */
            ackedVersionNo: number;
            approvedVersionNo: number | null;
            deprecated: boolean;
            /** @description 확인한 판보다 새 판이 승인됨 */
            changed: boolean;
            canAck: boolean;
        };
        ArtifactSourceResponseDto: {
            /** @description 복사본이 아니면 null (053) */
            source: components["schemas"]["ArtifactSourceDto"] | null;
        };
        LinkDto: {
            /** @example PRN-AA-0007@v2 */
            citation: string;
            title: string | null;
            /** @enum {string} */
            relation: "grounds" | "applies" | "supersedes" | "relates" | "extends" | "evidence";
            needsReview: boolean;
            accessible: boolean;
            targetStatus: components["schemas"]["VersionStatus"] | null;
        };
        LinksDto: {
            upstream: components["schemas"]["LinkDto"][];
            downstream: components["schemas"]["LinkDto"][];
        };
        UpdateMetadataDto: {
            termIds?: string[];
            tags?: string[];
            /** @description 007 프로젝트 `{부문}/{코드}`(ADR·리뷰만), null이면 해제 */
            projectCode?: string | null;
        };
        DeprecateDto: {
            reason: string;
        };
        CommentDto: {
            /** Format: uuid */
            id: string;
            author: components["schemas"]["UserRefDto"];
            /** @description 마크다운 */
            body: string;
            /** @description 댓글 대상 위치(예: item:7) */
            anchor: string | null;
            /** Format: date-time */
            createdAt: string;
            resolvedBy: components["schemas"]["UserRefDto"] | null;
            /** Format: date-time */
            resolvedAt: string | null;
            replies: components["schemas"]["CommentDto"][];
            /** @description 지금 사용자가 지울 수 있는가(작성자, 답글 없음, 확정 전 버전) */
            canDelete: boolean;
        };
        AddCommentDto: {
            body: string;
            /** Format: uuid */
            parentId?: string;
            /** @description 댓글 대상 위치(예: item:7). 답글은 상위 댓글 위치를 따른다 */
            anchor?: string;
        };
        /** @enum {string} */
        SpecType: "text" | "number" | "select" | "boolean" | "date";
        /** @enum {string} */
        SpecBound: "min" | "max";
        SpecFieldDto: {
            key: string;
            label: string;
            type: components["schemas"]["SpecType"];
            unit: string | null;
            bound: components["schemas"]["SpecBound"] | null;
            options: string[];
        };
        TaxonomyTermDetailDto: {
            /** Format: uuid */
            id: string;
            scheme: components["schemas"]["TaxonomyScheme"];
            /** @example cloud */
            code: string;
            /** @example 클라우드 */
            label: string;
            active: boolean;
            /** @description 이 분류가 붙은 산출물 수(목록 조회에서만) */
            usage?: number;
            /**
             * Format: uuid
             * @description 기술 카테고리 대분류 id(소분류만)
             */
            parentId: string | null;
            /** @description 소분류 스펙 틀(대분류·영역은 빈 배열) */
            specTemplate: components["schemas"]["SpecFieldDto"][];
        };
        CreateTermDto: {
            code: string;
            label: string;
            /**
             * Format: uuid
             * @description 대분류 id. 주면 소분류로 만든다
             */
            parentId?: string;
            /** @description 소분류 스펙 틀(최대 12칸) */
            specTemplate?: components["schemas"]["SpecFieldDto"][];
        };
        UpdateTermDto: {
            label?: string;
            active?: boolean;
            /** @description 소분류 스펙 틀 교체(최대 12칸) */
            specTemplate?: components["schemas"]["SpecFieldDto"][];
            /** @description 같은 상위 안의 표시 순서 */
            sortOrder?: number;
        };
        TechnologyCategoryDto: {
            /** Format: uuid */
            id: string;
            scheme: components["schemas"]["TaxonomyScheme"];
            code: string;
            label: string;
            active: boolean;
            /** Format: uuid */
            parentId: string | null;
        };
        TechnologyRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        /** @enum {string} */
        TechnologyRelationKind: "runs_on" | "provided_by" | "implements" | "succeeds";
        TechnologyRelationDto: {
            /** Format: uuid */
            id: string;
            kind: components["schemas"]["TechnologyRelationKind"];
            /**
             * @description out = 이 기술 → 상대, in = 상대 → 이 기술
             * @enum {string}
             */
            direction: "out" | "in";
            technology: components["schemas"]["TechnologyRefDto"];
            versionNote: string | null;
        };
        TechnologyDto: {
            /** Format: uuid */
            id: string;
            /** @example PostgreSQL */
            name: string;
            aliases: string[];
            defaultCategory: components["schemas"]["TechnologyCategoryDto"];
            active: boolean;
            mergedInto: components["schemas"]["TechnologyRefDto"] | null;
            relations: components["schemas"]["TechnologyRelationDto"][];
        };
        TechnologyPageDto: {
            items: components["schemas"]["TechnologyDto"][];
            total: number;
            page: number;
            limit: number;
        };
        CreateTechnologyDto: {
            name: string;
            aliases?: string[];
            /** Format: uuid */
            defaultCategoryId: string;
        };
        UpdateTechnologyDto: {
            name?: string;
            aliases?: string[];
            /** Format: uuid */
            defaultCategoryId?: string;
            active?: boolean;
        };
        MergeTechnologyDto: {
            /**
             * Format: uuid
             * @description 남는 기술
             */
            intoId: string;
        };
        CreateRelationDto: {
            /**
             * Format: uuid
             * @description 도착 기술
             */
            toId: string;
            kind: components["schemas"]["TechnologyRelationKind"];
            /** @example 3.x는 Java 17 이상 */
            versionNote?: string | null;
        };
        SystemDivisionDto: {
            code: components["schemas"]["DivisionCode"];
            name: string;
        };
        ClientRefDto: {
            /** Format: uuid */
            id: string;
            /** @example 삼성생명 */
            name: string;
        };
        SystemRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        SystemDto: {
            /** Format: uuid */
            id: string;
            /** @example 차세대 계정계 */
            name: string;
            aliases: string[];
            division: components["schemas"]["SystemDivisionDto"];
            /** @description 053 고객사 */
            client: components["schemas"]["ClientRefDto"] | null;
            active: boolean;
            mergedInto: components["schemas"]["SystemRefDto"] | null;
        };
        SystemPageDto: {
            items: components["schemas"]["SystemDto"][];
            total: number;
            page: number;
            limit: number;
        };
        CreateSystemDto: {
            name: string;
            aliases?: string[];
            divisionCode: components["schemas"]["DivisionCode"];
            /**
             * Format: uuid
             * @description 053 고객사(그 부문의 고객사). null이면 없음
             */
            clientId?: string | null;
        };
        UpdateSystemDto: {
            name?: string;
            aliases?: string[];
            divisionCode?: components["schemas"]["DivisionCode"];
            /**
             * Format: uuid
             * @description 053 고객사(그 부문의 고객사). null이면 없음
             */
            clientId?: string | null;
            active?: boolean;
        };
        MergeSystemDto: {
            /**
             * Format: uuid
             * @description 남는 시스템
             */
            intoId: string;
        };
        ClientDivisionDto: {
            code: components["schemas"]["DivisionCode"];
            name: string;
        };
        ClientDto: {
            /** Format: uuid */
            id: string;
            /** @example 삼성생명 */
            name: string;
            aliases: string[];
            division: components["schemas"]["ClientDivisionDto"];
            active: boolean;
            /** @description 이 고객사에 속한 프로젝트 수 */
            projectCount: number;
            /** @description 이 고객사에 속한 시스템 수 */
            systemCount: number;
            /** @description 고치기·사용 중지 가능(관리자, 그 부문 아키텍트) */
            canManage: boolean;
        };
        CreateClientDto: {
            divisionCode: components["schemas"]["DivisionCode"];
            name: string;
            aliases?: string[];
        };
        UpdateClientDto: {
            name?: string;
            aliases?: string[];
            active?: boolean;
        };
        SearchHitDto: {
            /** @example PRN-AA-0007 */
            code: string;
            title: string;
            type: components["schemas"]["ArtifactType"];
            status: components["schemas"]["VersionStatus"];
            needsReview: boolean;
            /** @example /artifacts/PRN-AA-0007 */
            href: string;
        };
        TechIntelRunDto: {
            /** @description 확인한 기술 수 */
            technologies: number;
            /** @description 이번에 자동으로 출처를 이은 기술 수 */
            linked: number;
            /** @description 확인에 실패한 기술 수 */
            failed: number;
            /** @description 찾은 소식 수(이미 알린 것 포함) */
            findings: number;
            /** @description 웹훅으로 새로 알린 수 */
            notified: number;
        };
        TechIntelSourceDto: {
            /**
             * @description null이면 연결 끊음
             * @example spring-boot
             */
            eolProduct?: string | null;
            /**
             * @description 버전 없는 purl. null이면 연결 끊음
             * @example pkg:maven/org.springframework/spring-webmvc
             */
            osvPackage?: string | null;
        };
        TechIntelSourceViewDto: {
            eolProduct: string | null;
            osvPackage: string | null;
            pinned: boolean;
        };
        StackSystemDivisionDto: {
            code: string;
            name: string;
        };
        StackSystemDto: {
            /** Format: uuid */
            id: string;
            name: string;
            division: components["schemas"]["StackSystemDivisionDto"];
            /**
             * Format: uuid
             * @description 053 고객사
             */
            clientId: string | null;
        };
        /**
         * @description ok 가능 · blocked 불가 · unknown 미정
         * @enum {string}
         */
        TransitionVerdict: "ok" | "blocked" | "unknown";
        /** @enum {string} */
        JdkVersion: "8" | "11" | "17" | "21" | "25";
        JdkVerdictDto: {
            /** @description ok 가능 · blocked 불가 · unknown 미정 */
            verdict: components["schemas"]["TransitionVerdict"];
            /** @description 불가를 만든 솔루션 */
            blockedBy: string[];
            /** @description 확인 중이라 미정을 만든 솔루션 */
            checking: string[];
            version: components["schemas"]["JdkVersion"];
        };
        VerdictDto: {
            /** @description ok 가능 · blocked 불가 · unknown 미정 */
            verdict: components["schemas"]["TransitionVerdict"];
            /** @description 불가를 만든 솔루션 */
            blockedBy: string[];
            /** @description 확인 중이라 미정을 만든 솔루션 */
            checking: string[];
        };
        TransitionDto: {
            solutionCount: number;
            jdk: components["schemas"]["JdkVerdictDto"][];
            /** @description 가능한 가장 높은 JDK */
            highestJdk: components["schemas"]["JdkVersion"] | null;
            /** @description Spring Boot 3(jakarta + JDK 17 이상) */
            boot3: components["schemas"]["VerdictDto"];
            /** @description Spring Boot 2.x(javax) 유지 */
            boot2: components["schemas"]["VerdictDto"];
            /** @description 컨테이너 전환 */
            container: components["schemas"]["VerdictDto"];
            /** @description 서버 교체 시 재발급이 필요한 솔루션 */
            reissue: string[];
            /** @description 재발급 확인 중이지만 IP·MAC·호스트 종속이라 재발급이 필요해 보이는 솔루션 */
            reissuePresumed: string[];
            /** @description 재개발 시 연동 방식이 바뀌는 솔루션 */
            integrationChange: string[];
            /** @description 확인 중 칸 수 */
            unknownCount: number;
        };
        /** @enum {string} */
        ServerRole: "web" | "was" | "app" | "db" | "batch" | "other";
        /** @enum {string} */
        ServerEnvironment: "prod" | "stage" | "dev";
        StackTechnologyDto: {
            /** Format: uuid */
            id: string;
            /** @example JEUS */
            name: string;
            /**
             * @description 기본 소분류 이름
             * @example WAS·런타임
             */
            category: string;
        };
        /** @enum {string} */
        EolState: "eol" | "soon" | "supported" | "unknown";
        TechIntelCycleDto: {
            /** @example 3.2 */
            name: string;
            /** Format: date */
            eolFrom: string | null;
            state: components["schemas"]["EolState"];
        };
        TechVulnerabilityCountsDto: {
            CRITICAL: number;
            HIGH: number;
            MODERATE: number;
            LOW: number;
            UNKNOWN: number;
        };
        TechVulnerabilityDto: {
            osvId: string;
            cve: string | null;
            /** @enum {string|null} */
            severity: "CRITICAL" | "HIGH" | "MODERATE" | "LOW" | null;
            summary: string;
        };
        TechVulnerabilitiesDto: {
            total: number;
            bySeverity: components["schemas"]["TechVulnerabilityCountsDto"];
            /** @description 심각한 순 5건 */
            top: components["schemas"]["TechVulnerabilityDto"][];
        };
        TechIntelDto: {
            /** @description endoflife.date 제품 이름 */
            eolProduct: string | null;
            /** @description OSV 조회 purl */
            osvPackage: string | null;
            /** @description 출처를 관리자가 정했음(자동 연결이 덮어쓰지 않음) */
            pinned: boolean;
            latestVersion: string | null;
            /** Format: date */
            latestReleasedOn: string | null;
            /** Format: date-time */
            checkedAt: string | null;
            /** @description 마지막 확인 실패 이유 */
            error: string | null;
            /** @description 최소 버전이 속한 주기 */
            cycle: components["schemas"]["TechIntelCycleDto"] | null;
            /** @description 최소 버전의 알려진 취약점 */
            vulnerabilities: components["schemas"]["TechVulnerabilitiesDto"];
        };
        /** @enum {string} */
        BaselineLevel: "standard" | "allowed" | "assess" | "sunset" | "prohibited";
        StackBaselineDto: {
            level: components["schemas"]["BaselineLevel"];
            /** @example BSL-TA-0001@v1 #4 */
            citation: string;
            /** @example 클라우드·데이터 공통 기준선 */
            baseline: string;
            /** @example 12 이하 */
            versionLabel: string;
            /** @example 2027-06-30 */
            sunsetOn: string | null;
            sunsetPassed: boolean;
            description: string;
        };
        StackComponentDto: {
            /** Format: uuid */
            id: string;
            technology: components["schemas"]["StackTechnologyDto"];
            /** @example 8.5.4 */
            version: string;
            note: string | null;
            /** @description 이 버전의 지원 종료·취약점(출처가 없으면 null) */
            intel: components["schemas"]["TechIntelDto"] | null;
            /** @description 시스템 부문에서 이 설치 버전을 덮는 기준선 항목(없으면 null) */
            baseline: components["schemas"]["StackBaselineDto"] | null;
            /** @description 시스템 부문 기준선이 이 설치 버전을 금지·퇴출 예정으로 둠 */
            violation: boolean;
            /** @description 기준선 위반이거나 지원 종료·종료 임박이거나 알려진 취약점이 있음(경고 표시 대상) */
            flagged: boolean;
        };
        StackServerDto: {
            /** Format: uuid */
            id: string;
            role: components["schemas"]["ServerRole"];
            environment: components["schemas"]["ServerEnvironment"];
            /** @example AP 서버 */
            name: string;
            count: number;
            cpuCores: number | null;
            memoryGb: number | null;
            components: components["schemas"]["StackComponentDto"][];
        };
        SystemStackDto: {
            system: components["schemas"]["StackSystemDto"];
            /** @description 064 고객사 솔루션 제약으로 계산한 전환 가능 범위(고객사·솔루션이 없으면 null) */
            transition: components["schemas"]["TransitionDto"] | null;
            /** @description 고칠 때 그대로 돌려준다(동시 수정 막기) */
            version: number;
            /** Format: date-time */
            updatedAt: string | null;
            /** @description 이 사용자가 고칠 수 있음 */
            canEdit: boolean;
            servers: components["schemas"]["StackServerDto"][];
        };
        StackComponentInputDto: {
            /** Format: uuid */
            technologyId: string;
            /**
             * @description 설치된 정확한 버전
             * @example 8.5.4
             */
            version: string;
            note?: string | null;
        };
        StackServerInputDto: {
            role: components["schemas"]["ServerRole"];
            environment: components["schemas"]["ServerEnvironment"];
            /** @example AP 서버 */
            name: string;
            count: number;
            cpuCores?: number | null;
            memoryGb?: number | null;
            components: components["schemas"]["StackComponentInputDto"][];
        };
        SaveSystemStackDto: {
            /** @description 읽을 때 받은 version */
            version: number;
            servers: components["schemas"]["StackServerInputDto"][];
        };
        UsageTechnologyRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        UsageDivisionDto: {
            code: string;
            name: string;
        };
        UsageSystemDto: {
            /** Format: uuid */
            id: string;
            name: string;
            division: components["schemas"]["UsageDivisionDto"];
        };
        UsageEolDto: {
            /** @example 11 */
            cycle: string;
            /** Format: date */
            eolFrom: string | null;
            /** @enum {string} */
            state: "supported" | "soon" | "eol" | "unknown";
        };
        UsageInstallDto: {
            /** @example 19.21 */
            version: string;
            system: components["schemas"]["UsageSystemDto"];
            /** @description 이 버전이 깔린 서버 대수 */
            servers: number;
            /**
             * @example [
             *       "prod",
             *       "dev"
             *     ]
             */
            environments: string[];
            /** @description 시스템 부문 기준선에서 이 버전의 수준 */
            baseline: components["schemas"]["StackBaselineDto"] | null;
            eol: components["schemas"]["UsageEolDto"] | null;
            /** @description 알려진 취약점 수 */
            vulnerabilities: number;
            /** @description 기준선 금지·퇴출 예정 */
            violation: boolean;
            /** @description 위반·지원 종료(임박)·취약점 중 하나 */
            flagged: boolean;
        };
        UsageTechnologyDto: {
            technology: components["schemas"]["UsageTechnologyRefDto"];
            /** @description 쓰는 시스템 수 */
            systems: number;
            flagged: boolean;
            installs: components["schemas"]["UsageInstallDto"][];
        };
        StackUsageDto: {
            /** @description 읽은 시스템 수 */
            systems: number;
            /** @description 눈에 띄게 할 것 먼저, 쓰는 시스템 많은 순 */
            technologies: components["schemas"]["UsageTechnologyDto"][];
        };
        SolutionDivisionDto: {
            code: string;
            name: string;
        };
        SolutionClientDto: {
            /** Format: uuid */
            id: string;
            name: string;
            active: boolean;
            division: components["schemas"]["SolutionDivisionDto"];
        };
        /**
         * @description JDK 8 지원
         * @enum {string}
         */
        AnswerState: "yes" | "no" | "checking";
        SolutionTechnologyDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        /** @enum {string} */
        SolutionPriority: "high" | "medium" | "low";
        SolutionSystemDto: {
            /** Format: uuid */
            id: string;
            name: string;
            /** @description 지금은 다른 고객사 시스템(계산에서 빠짐) */
            otherClient: boolean;
        };
        ClientSolutionDto: {
            /** @description JDK 8 지원 */
            jdk8: components["schemas"]["AnswerState"];
            /** @description JDK 11 지원 */
            jdk11: components["schemas"]["AnswerState"];
            /** @description JDK 17 지원 */
            jdk17: components["schemas"]["AnswerState"];
            /** @description JDK 21 지원 */
            jdk21: components["schemas"]["AnswerState"];
            /** @description JDK 25 지원 */
            jdk25: components["schemas"]["AnswerState"];
            /** @description javax 지원 */
            javax: components["schemas"]["AnswerState"];
            /** @description jakarta 지원 */
            jakarta: components["schemas"]["AnswerState"];
            /** @description 재개발 시 연동 방식 변경 */
            integrationChange: components["schemas"]["AnswerState"];
            /** @description 라이선스 IP 종속 */
            ipBound: components["schemas"]["AnswerState"];
            /** @description 라이선스 MAC 종속 */
            macBound: components["schemas"]["AnswerState"];
            /** @description 라이선스 호스트명 종속 */
            hostBound: components["schemas"]["AnswerState"];
            /** @description 서버 변경 시 재발급 */
            reissueOnServerChange: components["schemas"]["AnswerState"];
            /** @description 컨테이너 환경 지원 */
            containerSupport: components["schemas"]["AnswerState"];
            /** Format: uuid */
            id: string;
            technology: components["schemas"]["SolutionTechnologyDto"];
            productVersion: string | null;
            vendor: string | null;
            priority: components["schemas"]["SolutionPriority"] | null;
            activex: boolean;
            recommendedVersion: string | null;
            integrationNote: string | null;
            licenseBasis: string | null;
            scaleOutBasis: string | null;
            note: string | null;
            source: string | null;
            systems: components["schemas"]["SolutionSystemDto"][];
            active: boolean;
            version: number;
            /** @description 확인 중 칸 수 */
            unknownCount: number;
            /** Format: date-time */
            updatedAt: string;
        };
        SystemTransitionDto: {
            /** Format: uuid */
            id: string;
            name: string;
            /** @description 솔루션이 없으면 null(판정하지 않음) */
            transition: components["schemas"]["TransitionDto"] | null;
        };
        ClientSolutionsDto: {
            client: components["schemas"]["SolutionClientDto"];
            canEdit: boolean;
            solutions: components["schemas"]["ClientSolutionDto"][];
            /** @description 고객사의 시스템별 전환 가능 범위 */
            systems: components["schemas"]["SystemTransitionDto"][];
        };
        SuggestedSystemDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        SaveClientSolutionDto: {
            /**
             * Format: uuid
             * @description 기술 카탈로그(쓰는 중인 기술)
             */
            technologyId: string;
            productVersion?: string | null;
            vendor?: string | null;
            priority?: components["schemas"]["SolutionPriority"] | null;
            activex: boolean;
            /** @description JDK 8 지원 */
            jdk8: components["schemas"]["AnswerState"];
            /** @description JDK 11 지원 */
            jdk11: components["schemas"]["AnswerState"];
            /** @description JDK 17 지원 */
            jdk17: components["schemas"]["AnswerState"];
            /** @description JDK 21 지원 */
            jdk21: components["schemas"]["AnswerState"];
            /** @description JDK 25 지원 */
            jdk25: components["schemas"]["AnswerState"];
            /** @description javax 지원 */
            javax: components["schemas"]["AnswerState"];
            /** @description jakarta 지원 */
            jakarta: components["schemas"]["AnswerState"];
            /** @description 재개발 시 연동 방식 변경 */
            integrationChange: components["schemas"]["AnswerState"];
            /** @description 라이선스 IP 종속 */
            ipBound: components["schemas"]["AnswerState"];
            /** @description 라이선스 MAC 종속 */
            macBound: components["schemas"]["AnswerState"];
            /** @description 라이선스 호스트명 종속 */
            hostBound: components["schemas"]["AnswerState"];
            /** @description 서버 변경 시 재발급 */
            reissueOnServerChange: components["schemas"]["AnswerState"];
            /** @description 컨테이너 환경 지원 */
            containerSupport: components["schemas"]["AnswerState"];
            recommendedVersion?: string | null;
            integrationNote?: string | null;
            licenseBasis?: string | null;
            scaleOutBasis?: string | null;
            note?: string | null;
            source?: string | null;
            /** @description 사용 시스템(그 고객사 시스템) */
            systemIds: string[];
        };
        UpdateClientSolutionDto: {
            /**
             * Format: uuid
             * @description 기술 카탈로그(쓰는 중인 기술)
             */
            technologyId: string;
            productVersion?: string | null;
            vendor?: string | null;
            priority?: components["schemas"]["SolutionPriority"] | null;
            activex: boolean;
            /** @description JDK 8 지원 */
            jdk8: components["schemas"]["AnswerState"];
            /** @description JDK 11 지원 */
            jdk11: components["schemas"]["AnswerState"];
            /** @description JDK 17 지원 */
            jdk17: components["schemas"]["AnswerState"];
            /** @description JDK 21 지원 */
            jdk21: components["schemas"]["AnswerState"];
            /** @description JDK 25 지원 */
            jdk25: components["schemas"]["AnswerState"];
            /** @description javax 지원 */
            javax: components["schemas"]["AnswerState"];
            /** @description jakarta 지원 */
            jakarta: components["schemas"]["AnswerState"];
            /** @description 재개발 시 연동 방식 변경 */
            integrationChange: components["schemas"]["AnswerState"];
            /** @description 라이선스 IP 종속 */
            ipBound: components["schemas"]["AnswerState"];
            /** @description 라이선스 MAC 종속 */
            macBound: components["schemas"]["AnswerState"];
            /** @description 라이선스 호스트명 종속 */
            hostBound: components["schemas"]["AnswerState"];
            /** @description 서버 변경 시 재발급 */
            reissueOnServerChange: components["schemas"]["AnswerState"];
            /** @description 컨테이너 환경 지원 */
            containerSupport: components["schemas"]["AnswerState"];
            recommendedVersion?: string | null;
            integrationNote?: string | null;
            licenseBasis?: string | null;
            scaleOutBasis?: string | null;
            note?: string | null;
            source?: string | null;
            /** @description 사용 시스템(그 고객사 시스템) */
            systemIds: string[];
            /** @description 읽을 때 받은 version */
            version: number;
        };
        SolutionVersionDto: {
            /** @description 읽을 때 받은 version */
            version: number;
        };
        CategoryParentDto: {
            /** Format: uuid */
            id: string;
            code: string;
            label: string;
        };
        ItemCategoryDto: {
            /** Format: uuid */
            id: string;
            scheme: string;
            code: string;
            label: string;
            active: boolean;
            parent: components["schemas"]["CategoryParentDto"] | null;
        };
        TechnologyBriefDto: {
            /** Format: uuid */
            id: string;
            name: string;
            aliases: string[];
            /** @description 기술 간 관계(FR-034) */
            relations: components["schemas"]["TechnologyRelationDto"][];
        };
        SpecDto: {
            /** @description 틀 칸 키. null = 자유 칸 */
            key: string | null;
            label: string;
            type: components["schemas"]["SpecType"];
            unit: string | null;
            bound: components["schemas"]["SpecBound"] | null;
            value: string;
            /** @example vCPU ≥ 4 */
            display: string;
        };
        RadarSourceDto: {
            code: string;
            versionNo: number;
            itemNo: number;
            name: string;
            scope: string[];
            /** @description 고객사 기준선 항목(053) */
            client: boolean;
            needsReview: boolean;
        };
        RadarOverrideDto: {
            level: components["schemas"]["BaselineLevel"];
            citation: string;
        };
        RadarEntryDto: {
            technology: components["schemas"]["TechnologyBriefDto"];
            level: components["schemas"]["BaselineLevel"];
            versionLabel: string;
            /** Format: date */
            sunsetOn: string | null;
            sunsetPassed: boolean;
            specs: components["schemas"]["SpecDto"][];
            source: components["schemas"]["RadarSourceDto"];
            /** @description 부문 재정의면 기반 값 */
            overrides: components["schemas"]["RadarOverrideDto"] | null;
            /** @description 상속 관계 없는 기준선끼리 다른 수준 */
            conflict: boolean;
            conflictWith: string[];
            /** @description 043 공식 동향. 출처를 모르는 기술은 null */
            intel: components["schemas"]["TechIntelDto"] | null;
        };
        RadarCellsDto: {
            standard: components["schemas"]["RadarEntryDto"][];
            allowed: components["schemas"]["RadarEntryDto"][];
            assess: components["schemas"]["RadarEntryDto"][];
            sunset: components["schemas"]["RadarEntryDto"][];
            prohibited: components["schemas"]["RadarEntryDto"][];
        };
        RadarCategoryDto: {
            /** @description 소분류(대분류는 parent) */
            category: components["schemas"]["ItemCategoryDto"];
            cells: components["schemas"]["RadarCellsDto"];
        };
        RadarDto: {
            categories: components["schemas"]["RadarCategoryDto"][];
        };
        BaselineExportDto: {
            /** @enum {string} */
            kind: "radar" | "baseline";
            area?: components["schemas"]["ArchitectArea"];
            /** @enum {string} */
            division?: "FIN" | "AIR" | "LOG" | "MOB";
            /** @description kind=baseline일 때 */
            baselineCode?: string;
            versionNo?: number;
        };
        BaselineExportResultDto: {
            exportId: string;
            /** Format: date-time */
            exportedAt: string;
            exporter: components["schemas"]["UserRefDto"];
        };
        ScopeViewDto: {
            /** @enum {string} */
            kind: "common" | "divisions";
            codes?: string[];
        };
        BaselineSummaryDto: {
            code: string;
            area: components["schemas"]["ArchitectArea"];
            name: string;
            status: components["schemas"]["VersionStatus"];
            versionNo: number;
            hasOpenDraft: boolean;
            scope: components["schemas"]["ScopeViewDto"];
            itemCount: number;
            needsReview: boolean;
            terms: components["schemas"]["TaxonomyTermDto"][];
            tags: components["schemas"]["TagDto"][];
            /** Format: date-time */
            updatedAt: string;
        };
        BaselinePageDto: {
            items: components["schemas"]["BaselineSummaryDto"][];
            total: number;
            page: number;
            limit: number;
        };
        ItemOverrideDto: {
            citation: string;
            level: components["schemas"]["BaselineLevel"];
            versionLabel: string;
        };
        ItemDto: {
            no: number;
            technology: components["schemas"]["TechnologyBriefDto"];
            category: components["schemas"]["ItemCategoryDto"];
            specs: components["schemas"]["SpecDto"][];
            minVersion: string | null;
            maxVersion: string | null;
            /** @example 17 이상 */
            versionLabel: string;
            level: components["schemas"]["BaselineLevel"];
            /** Format: date */
            sunsetOn: string | null;
            sunsetPassed: boolean;
            description: string;
            replacementNo: number | null;
            /** @example BSL-TA-0003@v2 #7 PostgreSQL */
            citation: string;
            /** @enum {string} */
            origin: "own" | "inherited" | "overridden" | "added";
            overrides: components["schemas"]["ItemOverrideDto"] | null;
            /** @description 해결 안 된 항목 댓글 수 */
            commentCount: number;
        };
        ReferenceDto: {
            code: string;
            versionNo: number;
            name: string;
            citation: string;
            latestVersionNo: number | null;
            /** @enum {string} */
            state: "current" | "superseded" | "deprecated";
        };
        ReadinessProblemDto: {
            /** @enum {string} */
            type: "relation-conflict" | "incomplete" | "grounds-scope" | "item-overlap" | "sunset-date" | "override-overlap" | "missing-replacement";
            message: string;
            itemNos: number[];
            /** @description false면 경고 */
            blocking: boolean;
        };
        ReviewerDto: {
            user: components["schemas"]["UserRefDto"];
            /** @enum {string} */
            decision: "pending" | "approved" | "rejected";
            comment: string | null;
            /** Format: date-time */
            decidedAt: string | null;
            removed: boolean;
            /** @description 이 검토자가 덮는 부문 */
            divisionCodes: string[];
        };
        ReviewRequestDto: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "approve" | "deprecate";
            /** @enum {string} */
            status: "open" | "approved" | "rejected" | "withdrawn";
            reason: string | null;
            replacementCode: string | null;
            requestedBy: components["schemas"]["UserRefDto"];
            /** Format: date-time */
            requestedAt: string;
            reviewers: components["schemas"]["ReviewerDto"][];
        };
        BaselinePermissionsDto: {
            edit: boolean;
            requestReview: boolean;
            manageReview: boolean;
            decide: boolean;
            revise: boolean;
            deprecate: boolean;
            comment: boolean;
            metadata: boolean;
            export: boolean;
            clearNeedsReview: boolean;
        };
        BaselineVersionDto: {
            /** @example BSL-TA-0003 */
            code: string;
            area: components["schemas"]["ArchitectArea"];
            versionNo: number;
            /** @example BSL-TA-0003@v2 */
            citation: string;
            status: components["schemas"]["VersionStatus"];
            name: string;
            overview: string;
            scope: components["schemas"]["ScopeViewDto"];
            /** @description 유효 항목(기반이 있으면 상속 포함) */
            items: components["schemas"]["ItemDto"][];
            grounds: components["schemas"]["ReferenceDto"][];
            base: components["schemas"]["ReferenceDto"] | null;
            /** @description 작성 중·반려일 때 검토 요청 사전 검사 */
            problems: components["schemas"]["ReadinessProblemDto"][];
            needsReview: boolean;
            needsReviewCauses: string[];
            latestApprovedVersionNo: number | null;
            author: components["schemas"]["UserRefDto"];
            editors: components["schemas"]["UserRefDto"][];
            /** Format: date-time */
            approvedAt: string | null;
            /** Format: date-time */
            createdAt: string;
            reviewRequest: components["schemas"]["ReviewRequestDto"] | null;
            unresolvedComments: number;
            etag: string;
            permissions: components["schemas"]["BaselinePermissionsDto"];
        };
        BaselineHistoryDto: {
            versionNo: number;
            status: components["schemas"]["VersionStatus"];
            author: components["schemas"]["UserRefDto"];
            approvedBy: components["schemas"]["UserRefDto"][];
            /** Format: date-time */
            approvedAt: string | null;
            rejectionReasons: string[];
            /** Format: date-time */
            createdAt: string;
        };
        BaselineDetailDto: {
            code: string;
            area: components["schemas"]["ArchitectArea"];
            owner: components["schemas"]["UserRefDto"];
            /** @enum {string} */
            lifecycle: "active" | "deprecated";
            replacedBy: string | null;
            current: components["schemas"]["BaselineVersionDto"];
            openDraftVersionNo: number | null;
            versions: components["schemas"]["BaselineHistoryDto"][];
            /** @description 이 기준선을 참조하는 산출물(볼 수 있는 것만) */
            referencedBy: components["schemas"]["LinkDto"][];
            terms: components["schemas"]["TaxonomyTermDto"][];
            tags: components["schemas"]["TagDto"][];
            /** @description 메타데이터 락(PATCH /artifacts/{code}/metadata) */
            etag: string;
        };
        BaselineScopeDto: {
            /** @enum {string} */
            kind: "common" | "divisions" | "clients";
            /** @description kind=divisions일 때 1개 이상 */
            codes?: ("FIN" | "AIR" | "LOG" | "MOB")[];
            /** @description kind=clients일 때 고객사 1개 이상(053) */
            ids?: string[];
        };
        CopyBaselineDto: {
            scope: components["schemas"]["BaselineScopeDto"];
        };
        CreatedBaselineDto: {
            /** @example BSL-TA-0003 */
            code: string;
        };
        CreateBaselineDto: {
            area: components["schemas"]["ArchitectArea"];
            name: string;
            scope: components["schemas"]["BaselineScopeDto"];
            /** @description 마크다운 */
            overview?: string;
        };
        SpecInputDto: {
            /** @description 스펙 틀 칸 키. null = 자유 칸 */
            key: string | null;
            /** @description 자유 칸 이름(틀 칸이면 무시) */
            label?: string | null;
            /** @description 빈 값은 저장하지 않는다 */
            value: string;
        };
        ItemInputDto: {
            /** @description 기존 항목 번호. 새 항목은 생략(서버 발급) */
            no?: number;
            /** Format: uuid */
            technologyId: string;
            /** Format: uuid */
            categoryId: string;
            /** @example 17 */
            minVersion?: string | null;
            maxVersion?: string | null;
            level: components["schemas"]["BaselineLevel"];
            /**
             * Format: date
             * @description level=sunset일 때만
             */
            sunsetOn?: string | null;
            /** @description 마크다운 */
            description?: string;
            replacementNo?: number | null;
            /** @description 스펙 값(FR-033) */
            specs?: components["schemas"]["SpecInputDto"][];
        };
        EditBaselineDraftDto: {
            name: string;
            scope: components["schemas"]["BaselineScopeDto"];
            overview: string;
            items: components["schemas"]["ItemInputDto"][];
            /**
             * @example [
             *       "PRN-TA-0001@v1"
             *     ]
             */
            grounds: string[];
            /** @example BSL-TA-0001@v3 */
            base?: string | null;
        };
        ReferenceCandidateDto: {
            code: string;
            versionNo: number;
            name: string;
            citation: string;
            scope: components["schemas"]["ScopeViewDto"];
        };
        CandidateDto: {
            /** Format: uuid */
            userId: string;
            name: string;
            divisionCodes: string[];
            /** @description 이 후보가 채우는 검토자 요건 키(ADR 기준선 예외: 기준선 코드) */
            meets: string[];
        };
        RequestReviewDto: {
            reviewerIds: string[];
        };
        AddReviewersDto: {
            userIds: string[];
        };
        DecideDto: {
            /** @enum {string} */
            decision: "approve" | "reject";
            /** @description reject면 10자 이상 필수 */
            comment?: string;
            /** @description 해결 안 된 댓글이 있어도 승인 */
            acknowledgeUnresolved?: boolean;
        };
        BaselineDeprecationDto: {
            reason: string;
            /**
             * @description 대체 기준선(승인된 BSL)
             * @example BSL-TA-0004
             */
            replacementCode?: string;
            /** @description 승인본이 있으면 필수 */
            reviewerIds?: string[];
        };
        ClearNeedsReviewDto: {
            reason: string;
        };
        AiStatusDto: {
            /** @description AI 기능을 지금 쓸 수 있는지(설정 켜짐 + 제공자 키) */
            enabled: boolean;
        };
        AiDivisionPolicyDto: {
            code: components["schemas"]["DivisionCode"];
            name: string;
            externalTransfer: boolean;
        };
        AiSettingsDto: {
            enabled: boolean;
            /** @enum {string} */
            primaryProvider: "anthropic" | "google";
            primaryModel: string;
            /** @enum {string|null} */
            fallbackProvider: "anthropic" | "google" | null;
            fallbackModel: string | null;
            dailyLimit: number;
            /** @description 사용자별 하루 채팅 질문 수(008 FR-023) */
            chatDailyLimit: number;
            /** @description AI 배치 사용(009 FR-016) */
            layoutEnabled: boolean;
            /** @description 011 인용 뒷받침 판정 */
            judgeClaims: boolean;
            /** @description 011 범위 신뢰도 판정 */
            judgeScope: boolean;
            /** @description 011 ADR 점검 항목별 점수 */
            judgeAdrCheck: boolean;
            /** @description 011 컴플라이언스 사전 판정 */
            judgeCompliance: boolean;
            /** @description 판정 키(TYPESAFE_API_KEY)가 있어 판정을 쓸 수 있음 */
            judgeAvailable: boolean;
            /** @description 키가 있는 제공자 */
            configuredProviders: string[];
            divisions: components["schemas"]["AiDivisionPolicyDto"][];
            etag: string;
        };
        AiDivisionPolicyInputDto: {
            code: components["schemas"]["DivisionCode"];
            externalTransfer: boolean;
        };
        UpdateAiSettingsDto: {
            enabled?: boolean;
            /** @enum {string} */
            primaryProvider?: "anthropic" | "google";
            primaryModel?: string;
            /** @enum {string|null} */
            fallbackProvider?: "anthropic" | "google" | null;
            fallbackModel?: string | null;
            dailyLimit?: number;
            chatDailyLimit?: number;
            /** @description AI 배치 사용(009) */
            layoutEnabled?: boolean;
            /** @description 011 인용 뒷받침 판정 */
            judgeClaims?: boolean;
            /** @description 011 범위 신뢰도 판정 */
            judgeScope?: boolean;
            /** @description 011 ADR 점검 항목별 점수 */
            judgeAdrCheck?: boolean;
            /** @description 011 컴플라이언스 사전 판정 */
            judgeCompliance?: boolean;
            divisions?: components["schemas"]["AiDivisionPolicyInputDto"][];
        };
        AiJudgmentFeatureMetricsDto: {
            /** @enum {string} */
            feature: "claims" | "scope" | "adrCheck" | "compliance";
            calls: number;
            failed: number;
            avgMs: number | null;
            p95Ms: number | null;
            inputTokens: number;
        };
        AiJudgmentMetricsDto: {
            calls: number;
            failureRate: number;
            p95Ms: number | null;
            inputTokens: number;
            byFeature: components["schemas"]["AiJudgmentFeatureMetricsDto"][];
        };
        AiChatMetricsDto: {
            turns: number;
            completed: number;
            stopped: number;
            failed: number;
            failureRate: number;
            avgVerifiedRate: number | null;
            avgMs: number | null;
            helpfulRate: number | null;
        };
        AiLayoutMetricsDto: {
            surfaces: number;
            /** @description AI 배치로 보인 비율 */
            aiLayoutRate: number | null;
            fallbackByReason: {
                [key: string]: number;
            };
            droppedByReason: {
                [key: string]: number;
            };
        };
        AiKindCountDto: {
            advice: number;
            draftCheck: number;
            /** @description 054 제안 초안 */
            proposal: number;
        };
        AiDailyMetricDto: {
            date: string;
            requests: number;
            verifiedRate: number | null;
        };
        AiMetricsDto: {
            /** @description 011 보정 판정 묶음 */
            judgments: components["schemas"]["AiJudgmentMetricsDto"];
            /** @description 채팅 묶음(008 FR-025) */
            chat: components["schemas"]["AiChatMetricsDto"];
            /** @description AI 배치 묶음(009 FR-017) */
            layout: components["schemas"]["AiLayoutMetricsDto"];
            requests: number;
            byKind: components["schemas"]["AiKindCountDto"];
            failureRateByProvider: {
                [key: string]: number;
            };
            fallbackRate: number;
            verifiedRate: number | null;
            helpfulRate: number | null;
            conversionRate: number | null;
            daily: components["schemas"]["AiDailyMetricDto"][];
        };
        AttachmentUseDto: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            sendMode: "original" | "masked_text";
            /** @description 그림·개인정보 원본 전송 확인(FR-001b) */
            confirmedUnmasked: boolean;
        };
        /**
         * @description 047 사전영업/RFP(기본 rfp), 054 제안 초안(proposal: projectCode·projectDocuments 필수)
         * @enum {string}
         */
        AdviceStage: "presales" | "rfp" | "proposal";
        CreateAdviceDto: {
            /** @enum {string} */
            kind: "advice" | "draft_check" | "proposal";
            /** @description draft_check: 리뷰·ADR 초안 인용 CODE@vN */
            target?: string;
            attachments?: components["schemas"]["AttachmentUseDto"][];
            requirement?: string;
            /** @enum {string|null} */
            divisionCode?: "COMMON" | "FIN" | "AIR" | "LOG" | "MOB" | null;
            /** @description `{부문}/{코드}` */
            projectCode?: string | null;
            /** Format: uuid */
            systemId?: string | null;
            areas?: ("AA" | "TA" | "DA")[];
            /** @description 047 사전영업/RFP(기본 rfp), 054 제안 초안(proposal: projectCode·projectDocuments 필수) */
            stage?: components["schemas"]["AdviceStage"];
            /** @description 047 현행 시스템. 서버 구성으로 현행 위험을 만든다 */
            systemIds?: string[];
            /**
             * Format: uuid
             * @description 047 이어갈 사전영업 권고(내 것, 완료). stage=rfp일 때만
             */
            basedOnId?: string | null;
            /** @description 054 제안 초안 입력 프로젝트 문서(id는 문서 판 id). stage=proposal일 때 1개 이상 */
            projectDocuments?: components["schemas"]["AttachmentUseDto"][];
            /** @description 054 전략 메모(차별점·고객 관심사·수주 전략) */
            strategyNote?: string;
        };
        CreatedAiRequestDto: {
            /** Format: uuid */
            id: string;
            /** @description 같은 입력이 10분 안에 끝나 기존 요청을 돌려줌 */
            reused: boolean;
        };
        ResolveFindingDto: {
            /** @enum {string} */
            resolution: "dismissed" | "open";
        };
        /** @enum {string} */
        AiRequestStatus: "queued" | "scoping" | "awaiting_scope" | "researching" | "verifying" | "completed" | "failed" | "canceled";
        AiRequestSummaryDto: {
            /** Format: uuid */
            id: string;
            /** @example AI-01a2b3c4 */
            displayId: string;
            /** @enum {string} */
            kind: "advice" | "draft_check" | "proposal";
            status: components["schemas"]["AiRequestStatus"];
            stage: components["schemas"]["AdviceStage"];
            excerpt: string;
            division: string | null;
            project: components["schemas"]["ProjectRefDto"] | null;
            verifiedRate: number | null;
            /** @description AI가 낸 인용 수. null=결과 없음, 0=인용 없이 답함(확인률 없음) */
            citationTotal: number | null;
            /** @enum {string|null} */
            feedback: "helpful" | "not_helpful" | null;
            /** Format: date-time */
            createdAt: string;
        };
        AiRequestPageDto: {
            items: components["schemas"]["AiRequestSummaryDto"][];
            total: number;
            page: number;
            limit: number;
            /** @description 오늘(KST) 쓴 요청 수 */
            todayUsed: number;
            dailyLimit: number;
        };
        AiProgressDto: {
            toolCalls: number;
            /** @description 지금까지 살펴본 산출물 수 */
            examined: number;
            lastTool: string | null;
        };
        ScopeChoiceDto: {
            code: string;
            /** @description 0~1 */
            confidence: number;
        };
        ScopeProjectChoiceDto: {
            /** @description 프로젝트 코드, new(새 프로젝트), none(특정 프로젝트 없음) */
            choice: string;
            /** @description 0~1 */
            confidence: number;
        };
        ScopeAreasDto: {
            AA: number;
            TA: number;
            DA: number;
        };
        ScopeJudgmentDto: {
            /** @description 판정 모델 판 */
            model: string;
            division: components["schemas"]["ScopeChoiceDto"];
            project: components["schemas"]["ScopeProjectChoiceDto"];
            /** @description 영역별 필요 확률 */
            areas: components["schemas"]["ScopeAreasDto"];
            /** @description 부문·프로젝트 신뢰도 중 낮은 쪽 */
            confidence: number;
            /** @description 판정이 AI 제안과 같음 */
            agrees: boolean;
            /** @description 신뢰도가 높아 범위 확인을 건너뜀 */
            autoConfirmed: boolean;
        };
        ProposedScopeDto: {
            divisionCode: string;
            projectCode: string | null;
            newProjectName: string | null;
            reason: string;
            /** @description 011 범위 신뢰도(판정이 있을 때만) */
            judgment?: components["schemas"]["ScopeJudgmentDto"];
        };
        RedactionsDto: {
            phone: number;
            email: number;
            rrn: number;
            card: number;
            account: number;
        };
        AiSystemRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        AiRequestLinkDto: {
            /** Format: uuid */
            id: string;
            /** @example AI-01a2b3c4 */
            displayId: string;
        };
        AiContinuationDto: {
            /** Format: uuid */
            id: string;
            /** @example AI-01a2b3c4 */
            displayId: string;
            status: components["schemas"]["AiRequestStatus"];
            /** Format: date-time */
            createdAt: string;
        };
        /** @enum {string} */
        AttachmentMediaType: "pdf" | "docx" | "pptx" | "png" | "jpeg";
        AttachmentDto: {
            /** Format: uuid */
            id: string;
            fileName: string;
            mediaType: components["schemas"]["AttachmentMediaType"];
            sizeBytes: number;
            pageCount: number | null;
            hasImages: boolean;
            textRedactions: components["schemas"]["RedactionsDto"];
            /** @description PDF 원본 전송 시 가릴 수 없는 개인정보가 있음 */
            pdfTextHasPersonalData: boolean;
            /** @enum {string} */
            status: "uploaded" | "ready" | "rejected";
            rejectReason: string | null;
        };
        FindingCitationDto: {
            ref: string;
            /** @enum {string} */
            verdict: "verified" | "superseded";
            title: string | null;
        };
        DraftFindingDto: {
            seq: number;
            /** @enum {string} */
            category: "baseline_conflict" | "missing_ground" | "weak_answer" | "design_mismatch" | "weak_alternatives";
            /** @enum {string} */
            source: "system" | "ai";
            location: string;
            message: string;
            citations: components["schemas"]["FindingCitationDto"][];
            suggestedGround: string | null;
            /** @enum {string} */
            resolution: "open" | "applied" | "dismissed";
        };
        SupportSummaryDto: {
            /** @description 판정한 주장 수 */
            judged: number;
            /** @description 근거 약함 */
            weak: number;
            /** @description 확인 필요 */
            check: number;
        };
        ClaimTechnologyDto: {
            id: string | null;
            name: string;
            /** @description 권하거나 피하는 버전 */
            version?: string | null;
        };
        BaselineVerdictDto: {
            /** @enum {string} */
            status: "standard" | "allowed" | "assess" | "sunset" | "sunset_overdue" | "forbidden";
            item: string | null;
            /** @description 판정한 기준선 항목이 덮는 버전(예: "8 이하") */
            versions?: string;
            /** @description 버전 없이 판정했는데 버전마다 판정이 다르다 */
            versionUnclear?: boolean;
        };
        ClaimScopeDto: {
            divisionCode: string;
            projectCode: string | null;
        };
        ClaimCitationDto: {
            /** @example BSL-TA-0003@v2 #7 */
            ref: string;
            /** @enum {string} */
            verdict: "verified" | "superseded";
            currentVersionNo: number | null;
            title: string | null;
            /** @description 011 뒷받침 확률(판정 없으면 null) */
            support: number | null;
        };
        SourceRefDto: {
            attachmentId: string;
            page: number;
        };
        /** @enum {string} */
        SupportLevel: "supported" | "check" | "weak";
        SupportDto: {
            /** @description 인용 내용이 주장을 뒷받침할 확률(0~1) */
            probability: number;
            level: components["schemas"]["SupportLevel"];
            /** @description 판정 모델 판 */
            model: string;
        };
        /**
         * @description 047 근거 등급(시스템 판정)
         * @enum {string}
         */
        GroundTier: "internal" | "standard" | "reference" | "material" | "general";
        ClaimDto: {
            /** @example T-1 */
            key: string;
            statement: string;
            rationale: string;
            /** @enum {string} */
            confidence: "high" | "medium" | "low";
            /** @enum {string} */
            stance?: "recommend" | "avoid" | "consider";
            technology?: components["schemas"]["ClaimTechnologyDto"];
            /** @enum {string} */
            basis?: "baseline" | "ai_opinion";
            baselineVerdict?: components["schemas"]["BaselineVerdictDto"] | null;
            conflict: boolean;
            scope?: components["schemas"]["ClaimScopeDto"] | null;
            citations: components["schemas"]["ClaimCitationDto"][];
            removedCount: number;
            changedSince: boolean;
            sourceRefs: components["schemas"]["SourceRefDto"][];
            grounded: boolean;
            /** @description 011 인용 뒷받침(판정 없으면 null) */
            support: components["schemas"]["SupportDto"] | null;
            /** @description 047 근거 등급(시스템 판정) */
            tier?: components["schemas"]["GroundTier"];
            /** @description 047 관심사 */
            concern?: string;
            /** @description 047 시스템이 붙인 공개 정보(기술 동향·서버 구성) */
            facts?: string[];
            /** @description 047 제안 방향 장점 */
            pros?: string[];
            /** @description 047 제안 방향 단점 */
            cons?: string[];
        };
        AdviceSectionsDto: {
            principles: components["schemas"]["ClaimDto"][];
            technologies: components["schemas"]["ClaimDto"][];
            decisions: components["schemas"]["ClaimDto"][];
            similar: components["schemas"]["ClaimDto"][];
            risks: components["schemas"]["ClaimDto"][];
            current: components["schemas"]["ClaimDto"][];
            directions: components["schemas"]["ClaimDto"][];
            questions: components["schemas"]["ClaimDto"][];
            assumptions: components["schemas"]["ClaimDto"][];
            gaps: components["schemas"]["ClaimDto"][];
        };
        TierCountsDto: {
            internal: number;
            standard: number;
            reference: number;
            material: number;
            general: number;
        };
        /**
         * @description grounded 사내 기록 있음 · thin 기준·공개 정보만 · none 회사·공개 근거 없음
         * @enum {string}
         */
        CoverageLevel: "grounded" | "thin" | "none";
        CoverageDto: {
            /** @description 등급별 사실 주장 수(질문·가정·빈칸 제외) */
            counts: components["schemas"]["TierCountsDto"];
            /** @description grounded 사내 기록 있음 · thin 기준·공개 정보만 · none 회사·공개 근거 없음 */
            level: components["schemas"]["CoverageLevel"];
        };
        ConcernDto: {
            name: string;
            /** @description 그 관심사의 가장 높은 근거 등급 */
            tier: components["schemas"]["GroundTier"];
            claimKeys: string[];
            /** @description 빈칸이 있는 관심사 */
            gap: boolean;
        };
        /**
         * @description familiar 해 본 유형 · partial 일부만 · new 처음(사내 기록이 있는 관심사 없음)
         * @enum {string}
         */
        ExperienceLevel: "familiar" | "partial" | "new";
        ExperienceDto: {
            /** @description familiar 해 본 유형 · partial 일부만 · new 처음(사내 기록이 있는 관심사 없음) */
            level: components["schemas"]["ExperienceLevel"];
            /** @description 사내 기록이 있는 관심사(현행 시스템 제외) */
            known: string[];
            /** @description 사내 기록이 없는 관심사 */
            unknown: string[];
            /** @description 사내 기록으로 뒷받침된 비슷한 사례 수 */
            similar: number;
        };
        /** @enum {string} */
        AssumptionStatus: "confirmed" | "changed" | "unknown";
        AssumptionCheckDto: {
            /** @example A-1 */
            key: string;
            /** @description 사전영업의 가정 문장 */
            statement: string;
            status: components["schemas"]["AssumptionStatus"];
            note: string;
        };
        AdviceViewDto: {
            summary: string;
            scopeNote: string | null;
            noVerifiedGrounds: boolean;
            citationTotal: number;
            citationVerified: number;
            citationRemoved: number;
            /** @description 011 인용 뒷받침 요약(판정 없으면 null) */
            support: components["schemas"]["SupportSummaryDto"] | null;
            sections: components["schemas"]["AdviceSectionsDto"];
            coverage: components["schemas"]["CoverageDto"];
            concerns: components["schemas"]["ConcernDto"][];
            /** @description 047 해 본 유형인가 */
            experience: components["schemas"]["ExperienceDto"];
            /** @description 047 이어간 사전영업 가정 대조 */
            assumptionChecks: components["schemas"]["AssumptionCheckDto"][];
        };
        PathBindingDto: {
            /** @example /summary */
            "@path": string;
        };
        CreateSurfaceBodyDto: {
            surfaceId: string;
            /** @example https://tig.local/a2ui/governance/v1 */
            catalogId: string;
        };
        CreateSurfaceMessageDto: {
            /** @enum {string} */
            version: "1.0";
            createSurface: components["schemas"]["CreateSurfaceBodyDto"];
        };
        /** @enum {string} */
        GovernanceComponentName: "Column" | "Row" | "Tabs" | "Section" | "Summary" | "ScopeNote" | "VerifiedDial" | "ClaimList" | "TechVerdictTable" | "AlternativesCompare" | "DecisionList" | "SimilarList" | "RiskTable" | "Highlight" | "ActionBar" | "Button" | "Divider" | "RemainingClaims";
        SurfaceTabDto: {
            title: string;
            child: string;
        };
        SurfaceActionEventDto: {
            /** @enum {string} */
            name: "open_adr_draft" | "add_ground" | "regenerate" | "feedback";
            context?: {
                claims?: string[];
            };
        };
        SurfaceActionDto: {
            event: components["schemas"]["SurfaceActionEventDto"];
        };
        GovernanceComponentDto: {
            /** @example root */
            id: string;
            component: components["schemas"]["GovernanceComponentName"];
            children?: string[];
            child?: string;
            tabs?: components["schemas"]["SurfaceTabDto"][];
            title?: string;
            /** @enum {string} */
            emphasis?: "primary" | "default" | "subtle";
            /** @enum {string} */
            tone?: "neutral" | "info" | "warning" | "danger";
            /** @enum {string} */
            gap?: "sm" | "md" | "lg";
            wrap?: boolean;
            /** @description Summary·ScopeNote는 경로, Highlight는 40자 이하 Label */
            text?: string | components["schemas"]["PathBindingDto"];
            stats?: components["schemas"]["PathBindingDto"];
            /** @description 주장 key 목록 */
            claims?: string[];
            /** @description Highlight가 가리키는 주장 key */
            claim?: string;
            /** @enum {string} */
            variant?: "list" | "cards" | "compact" | "primary" | "default";
            showQuestions?: boolean;
            label?: string;
            action?: components["schemas"]["SurfaceActionDto"];
        };
        UpdateComponentsBodyDto: {
            surfaceId: string;
            components: components["schemas"]["GovernanceComponentDto"][];
        };
        UpdateComponentsMessageDto: {
            /** @enum {string} */
            version: "1.0";
            updateComponents: components["schemas"]["UpdateComponentsBodyDto"];
        };
        SurfaceStatsDto: {
            total: number;
            verified: number;
            removed: number;
            rate: number | null;
        };
        AdviceSurfaceDataDto: {
            summary: string;
            scopeNote: string | null;
            stats: components["schemas"]["SurfaceStatsDto"];
            /** @description 주장 key → 007 ClaimDto + section */
            claims: {
                [key: string]: components["schemas"]["ClaimDto"] & {
                    /** @enum {string} */
                    section: "principles" | "technologies" | "decisions" | "similar" | "risks" | "current" | "directions" | "questions" | "assumptions" | "gaps";
                };
            };
            sections?: {
                principles: string[];
                technologies: string[];
                decisions: string[];
                similar: string[];
                risks: string[];
                current: string[];
                directions: string[];
                questions: string[];
                assumptions: string[];
                gaps: string[];
            };
        };
        UpdateDataModelBodyDto: {
            surfaceId: string;
            /** @enum {string} */
            path: "/";
            value: components["schemas"]["AdviceSurfaceDataDto"];
        };
        UpdateDataModelMessageDto: {
            /** @enum {string} */
            version: "1.0";
            updateDataModel: components["schemas"]["UpdateDataModelBodyDto"];
        };
        AdviceSurfaceDto: {
            /** @example https://tig.local/a2ui/governance/v1 */
            catalogId: string;
            /** @example 1.0.0 */
            catalogVersion: string;
            fallback: boolean;
            /** @enum {string|null} */
            fallbackReason: "disabled" | "empty" | "invalid" | "timeout" | "provider_error" | "legacy" | null;
            create: components["schemas"]["CreateSurfaceMessageDto"];
            components: components["schemas"]["UpdateComponentsMessageDto"];
            data: components["schemas"]["UpdateDataModelMessageDto"];
        };
        AiRequestDto: {
            /** Format: uuid */
            id: string;
            /** @example AI-01a2b3c4 */
            displayId: string;
            /** @enum {string} */
            kind: "advice" | "draft_check" | "proposal";
            status: components["schemas"]["AiRequestStatus"];
            stage: components["schemas"]["AdviceStage"];
            excerpt: string;
            division: string | null;
            project: components["schemas"]["ProjectRefDto"] | null;
            verifiedRate: number | null;
            /** @description AI가 낸 인용 수. null=결과 없음, 0=인용 없이 답함(확인률 없음) */
            citationTotal: number | null;
            /** @enum {string|null} */
            feedback: "helpful" | "not_helpful" | null;
            /** Format: date-time */
            createdAt: string;
            /** @enum {string|null} */
            failure: "timeout" | "provider_error" | "invalid_output" | null;
            progress: components["schemas"]["AiProgressDto"];
            proposedScope: components["schemas"]["ProposedScopeDto"] | null;
            /** @description 관심 영역(요청자 지정 또는 판정) */
            areas: ("AA" | "TA" | "DA")[];
            /** @description 가린 요구사항(요청자·감사자만) */
            requirement: string;
            redactions: components["schemas"]["RedactionsDto"];
            system: components["schemas"]["AiSystemRefDto"] | null;
            /** @description 047 현행 시스템 */
            systems: components["schemas"]["AiSystemRefDto"][];
            /** @description 047 이어간 사전영업 권고 */
            basedOn: components["schemas"]["AiRequestLinkDto"] | null;
            /** @description 047 이 사전영업에서 이어간 요청(최근 5개) */
            continuations: components["schemas"]["AiContinuationDto"][];
            attachments: components["schemas"]["AttachmentDto"][];
            /** @description draft_check 대상 초안 */
            target: string | null;
            findings: components["schemas"]["DraftFindingDto"][];
            /** @enum {string|null} */
            providerNote: "fallback" | null;
            limitReached: boolean;
            excludedByPolicy: number;
            /** Format: date-time */
            groundsAsOf: string | null;
            /** Format: uuid */
            regenerateOf: string | null;
            feedbackComment: string | null;
            advice: components["schemas"]["AdviceViewDto"] | null;
            /** @description 009 A2UI 결과 화면(완료된 권고만) */
            surface: components["schemas"]["AdviceSurfaceDto"] | null;
            /** @description 보는 사람이 할 수 있는 결과 화면 동작(009 FR-014) */
            actions: ("open_adr_draft" | "add_ground" | "regenerate" | "feedback")[];
        };
        ConfirmScopeDto: {
            divisionCode: components["schemas"]["DivisionCode"];
            /** @description `{부문}/{코드}` */
            projectCode?: string | null;
            /** Format: uuid */
            systemId?: string | null;
        };
        AdrPreviewOptionDto: {
            name: string;
            pros: string[];
            cons: string[];
        };
        AdrDraftPreviewDto: {
            title: string;
            /** @enum {string} */
            area: "AA" | "TA" | "DA";
            divisionCodes: string[];
            projectCode: string | null;
            systemIds: string[];
            context: string;
            options: components["schemas"]["AdrPreviewOptionDto"][];
            decision: string;
            grounds: string[];
            claimKeys: string[];
        };
        CreatedAdrDraftDto: {
            code: string;
            versionNo: number;
        };
        RecordApplicationDto: {
            /** @enum {string} */
            action: "ground_added";
            /** @description 근거를 넣은 초안 CODE@vN */
            target: string;
            /** @description 추가한 근거 인용 */
            citation: string;
            claimKeys?: string[];
            findingSeq?: number;
        };
        FeedbackDto: {
            /** @enum {string} */
            rating: "helpful" | "not_helpful";
            comment?: string;
        };
        /** @enum {string} */
        FollowUpSection: "technologies" | "directions" | "gaps";
        /** @enum {string} */
        FollowUpState: "open" | "drafting" | "in_review" | "decided";
        /**
         * @description dropped = 반려·대체 — 보이지만 결정으로 치지 않는다
         * @enum {string}
         */
        FollowUpAdrState: "drafting" | "in_review" | "decided" | "dropped";
        /**
         * @description advice = 이 권고에서 만든 ADR, technology = 같은 프로젝트에서 같은 기술을 결정한 ADR
         * @enum {string}
         */
        FollowUpVia: "advice" | "technology";
        FollowUpAdrDto: {
            /** @example ADR-TA-0012 */
            code: string;
            title: string;
            /** @description 결정됐으면 승인 버전, 아니면 최신 버전 */
            versionNo: number;
            /** @description dropped = 반려·대체 — 보이지만 결정으로 치지 않는다 */
            state: components["schemas"]["FollowUpAdrState"];
            /** @description advice = 이 권고에서 만든 ADR, technology = 같은 프로젝트에서 같은 기술을 결정한 ADR */
            via: components["schemas"]["FollowUpVia"];
        };
        FollowUpItemDto: {
            /** @example G-1 */
            key: string;
            section: components["schemas"]["FollowUpSection"];
            statement: string;
            concern: string | null;
            technology: string | null;
            state: components["schemas"]["FollowUpState"];
            adrs: components["schemas"]["FollowUpAdrDto"][];
        };
        FollowUpCountsDto: {
            open: number;
            drafting: number;
            in_review: number;
            decided: number;
        };
        FollowUpDto: {
            items: components["schemas"]["FollowUpItemDto"][];
            counts: components["schemas"]["FollowUpCountsDto"];
        };
        ToolInputDto: {
            query: string | null;
            citation: string | null;
            divisionCode: string | null;
            projectCode: string | null;
            /** @description 시스템 이름, 없으면 id */
            system: string | null;
            names: string[];
        };
        ToolCallDto: {
            seq: number;
            /** @enum {string} */
            phase: "scoping" | "research";
            tool: string;
            /** @description 모델이 만든 원본 인자(감사 표시용, 모양 보장 없음) */
            args: Record<string, never>;
            /** @description 화면이 쓰는 도구 입력(서버가 읽어 정리) */
            input: components["schemas"]["ToolInputDto"];
            returnedCitations: string[];
            excludedByPolicy: number;
            truncated: boolean;
            durationMs: number;
            error: string | null;
        };
        ProvenanceDto: {
            /** Format: uuid */
            requestId: string;
            displayId: string;
            /**
             * @description 060 출처 요청 종류
             * @enum {string}
             */
            requestKind: "advice" | "draft_check" | "proposal";
            /** @enum {string} */
            action: "adr_draft_created" | "ground_added";
            citation: string | null;
            claimKeys: string[];
            /** Format: date-time */
            createdAt: string;
        };
        LastCheckDto: {
            /** Format: uuid */
            requestId: string | null;
            /** Format: date-time */
            checkedAt: string | null;
            openFindings: number;
        };
        ResponseDraftRowDto: {
            title: string;
            detail: string;
        };
        ResponseDraftRiskDto: {
            risk: string;
            mitigation: string;
        };
        ResponseDraftDto: {
            /** @description 대응 목표(비었을 수 있음) */
            goal: string;
            strategies: components["schemas"]["ResponseDraftRowDto"][];
            tasks: components["schemas"]["ResponseDraftRowDto"][];
            risks: components["schemas"]["ResponseDraftRiskDto"][];
            /** @description AI가 기댄 가정·확인할 점(편집 칸에 넣지 않는다) */
            notes: string[];
            model: string;
            /** @description 같은 고객사의 승인된 대응 전략을 참고로 준 수 */
            examples: number;
        };
        /** @enum {string} */
        DraftDimensionKey: "context" | "drivers" | "options" | "rationale" | "consequences" | "grounds";
        DraftDimensionDto: {
            key: components["schemas"]["DraftDimensionKey"];
            /** @description 0~1 정규화 점수 */
            score: number;
            /** @description 판정 신뢰도 0~1 */
            confidence: number;
            /** @description 가장 가까운 단계(0부터) */
            level: number;
            /** @description 단계 수 */
            levels: number;
            /** @description 그 단계의 기준표 서술 */
            explanation: string;
            /** @description 신뢰도가 낮아 사람 확인이 필요함 */
            uncertain: boolean;
        };
        DraftScoreBoardDto: {
            model: string;
            /** @description 항목 점수 가중 평균 0~1 */
            overall: number;
            /** @description 인용한 기준선 항목의 채택 수준과 충돌할 확률. 기준선 근거가 없으면 null */
            conflict: number | null;
            latencyMs: number;
            /** Format: date-time */
            createdAt: string;
            dimensions: components["schemas"]["DraftDimensionDto"][];
        };
        DraftScoresDto: {
            /** @description 판정이 꺼졌거나 실패했으면 null */
            board: components["schemas"]["DraftScoreBoardDto"] | null;
        };
        /** @enum {string} */
        ComplianceSuggestionChoice: "compliant" | "noncompliant" | "exception" | "na";
        ComplianceSuggestionDto: {
            /** @example K-1 */
            itemKey: string;
            choice: components["schemas"]["ComplianceSuggestionChoice"];
            confidence: number;
            probabilities: {
                [key: string]: number;
            };
            /** @description 증빙이 답변을 뒷받침할 확률. 증빙이 없으면 null */
            evidenceSupport: number | null;
        };
        CompliancePrejudgmentDto: {
            /** Format: uuid */
            runId: string | null;
            model: string | null;
            /** Format: date-time */
            createdAt: string | null;
            suggestions: components["schemas"]["ComplianceSuggestionDto"][];
        };
        AiSamplesDto: {
            /** @description 아무 화면에서의 채팅 예시 질문 */
            chatGeneral: string[];
            /** @description 원칙·ADR·기준선 화면의 채팅 예시 질문 */
            chatArtifact: string[];
            /** @description 프로젝트 화면의 채팅 예시 질문 */
            chatProject: string[];
            /** @description 시스템 화면의 채팅 예시 질문 */
            chatSystem: string[];
            /** @description AI 권고 결과 화면의 채팅 예시 질문 */
            chatAdvice: string[];
            /** @description 채팅 입력창 안내 문구 */
            chatPlaceholder: string[];
            /** @description 사전영업 요구사항 예시 */
            presalesRequirement: string[];
            /** @description RFP 요구사항 예시 */
            rfpRequirement: string[];
            /** Format: date-time */
            generatedAt: string | null;
        };
        GapDivisionCountDto: {
            /** @description 부문 코드(부문 없는 요청은 NONE) */
            code: string;
            count: number;
        };
        GapStageCountsDto: {
            presales: number;
            rfp: number;
        };
        GapLinkDto: {
            /** Format: uuid */
            id: string;
            /** @example AI-deadbeef */
            displayId: string;
            /** Format: date-time */
            finishedAt: string;
        };
        ConcernGapDto: {
            /** @description 검색 전 전체 순위(1부터) */
            rank: number;
            /** @description 관심사(같은 표기끼리 묶고 가장 많이 쓴 이름) */
            name: string;
            /** @description 이 관심사가 나온 권고 수 */
            requests: number;
            /** @description 그중 사내 기록(ADR·리뷰·평가) 근거가 없던 권고 수 */
            gapRequests: number;
            /** @description '정해야 할 것'으로 남은 권고 수 */
            openRequests: number;
            /** @description 권고마다 그 관심사의 가장 높은 근거 등급 분포 */
            tiers: components["schemas"]["TierCountsDto"];
            divisions: components["schemas"]["GapDivisionCountDto"][];
            stages: components["schemas"]["GapStageCountsDto"];
            /** Format: date-time */
            lastSeenAt: string;
            /** @description 정해야 할 것 문장(최근 것부터 셋까지) */
            openItems: string[];
            /** @description 열어 볼 수 있는 요청(요청자 본인·감사 권한) */
            links: components["schemas"]["GapLinkDto"][];
        };
        KnowledgeGapsDto: {
            days: number;
            division: string | null;
            stage: components["schemas"]["AdviceStage"] | null;
            /** @description 볼 수 있는 부문(null = 전체) */
            scope: string[] | null;
            /** @description 모은 권고 수 */
            requests: number;
            /** @description 관심사 수 */
            concerns: number;
            /** @description 사내 기록 근거가 한 번도 없던 관심사 수 */
            uncovered: number;
            /** @description 적용한 검색어 */
            q: string | null;
            /** @description 검색에 맞는 관심사 수(쪽 나누기 전) */
            total: number;
            /** @description 전체 관심사 중 가장 많이 나온 권고 수(막대 눈금) */
            maxRequests: number;
            page: number;
            limit: number;
            /** @description 공백 큰 순서, 이 쪽의 관심사 */
            items: components["schemas"]["ConcernGapDto"][];
        };
        IssueAttachmentDto: {
            fileName: string;
            mediaType: components["schemas"]["AttachmentMediaType"];
            sizeBytes: number;
        };
        IssuedAttachmentDto: {
            /** Format: uuid */
            id: string;
            /** @description 브라우저가 PUT으로 직접 올린다 */
            uploadUrl: string;
            /** Format: date-time */
            expiresAt: string;
        };
        ChatContextChipDto: {
            /** @enum {string} */
            kind: "artifact" | "project" | "system" | "advice";
            /** @description artifact는 CODE@vN, project는 {부문}/{코드}, system은 id */
            ref: string;
            versionNo: number | null;
            title: string;
            status: string | null;
            /** @description 승인 전 버전(근거 인용 불가, FR-013) */
            draft: boolean;
            /** @description 외부 전송이 꺼진 부문(맥락으로 보내지 않음, FR-012) */
            transferBlocked: boolean;
        };
        ChatTurnEventDto: {
            /** @enum {string} */
            type: "turn";
            /** Format: uuid */
            turnId: string;
            /** Format: uuid */
            conversationId: string;
            seq: number;
            context: components["schemas"]["ChatContextChipDto"][];
            redactions: {
                [key: string]: number;
            };
        };
        ChatStepDto: {
            seq: number;
            /** @description search_artifacts·get_artifact·get_project·get_system·check_technologies */
            tool: string;
            /** @description 모델이 만든 원본 인자(감사 표시용, 모양 보장 없음) */
            args: Record<string, never>;
            /** @description 화면이 단계 이름을 만드는 도구 입력 */
            input: components["schemas"]["ToolInputDto"];
            /** @enum {string} */
            status: "running" | "done" | "error";
            resultCount: number | null;
            /** @description 돌려준 CODE@vN */
            citations: string[];
            durationMs: number | null;
        };
        ChatStepEventDto: {
            /** @enum {string} */
            type: "step";
            step: components["schemas"]["ChatStepDto"];
        };
        ChatDeltaEventDto: {
            /** @enum {string} */
            type: "delta";
            /** @description 이어 붙일 글 조각(인용 토큰 포함 가능) */
            text: string;
        };
        ChatCitationDto: {
            /** @description removed면 없음 */
            ref?: string;
            /** @enum {string} */
            verdict: "verified" | "superseded" | "removed";
            /** @enum {string} */
            removedReason?: "not_found_or_forbidden" | "not_retrieved" | "invalid_item" | "not_approved" | "malformed";
            currentVersionNo?: number;
            title?: string;
            /** @description 011 뒷받침 확률(0~1) */
            support?: number;
        };
        ChatTechnologyVerdictDto: {
            name: string;
            /** @enum {string} */
            verdict: "standard" | "allowed" | "assess" | "sunset" | "sunset_overdue" | "forbidden" | "unknown";
            item: string | null;
        };
        ChatBlockDto: {
            key: string;
            /** @enum {string} */
            kind: "heading" | "paragraph" | "list_item" | "quote" | "code";
            depth: number;
            ordered: boolean;
            text: string;
            citations: components["schemas"]["ChatCitationDto"][];
            opinion: boolean;
            grounded: boolean;
            technologyVerdicts: components["schemas"]["ChatTechnologyVerdictDto"][];
            /** @description 011 인용 뒷받침(판정 있을 때만) */
            support?: components["schemas"]["SupportDto"];
        };
        ChatAnswerStatsDto: {
            total: number;
            verified: number;
            removed: number;
        };
        ChatAnswerDto: {
            /** @enum {string} */
            schema: "chat@1";
            blocks: components["schemas"]["ChatBlockDto"][];
            stats: components["schemas"]["ChatAnswerStatsDto"];
            /** @description 011 인용 뒷받침 요약(판정 있을 때만) */
            support?: components["schemas"]["SupportSummaryDto"];
        };
        ChatTechnologyFactDto: {
            name: string;
            /** @enum {string} */
            verdict: "standard" | "allowed" | "assess" | "sunset" | "sunset_overdue" | "forbidden" | "unknown";
            item: string | null;
            successors?: string[];
        };
        ChatTurnDto: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            conversationId: string;
            seq: number;
            /** @enum {string} */
            status: "streaming" | "completed" | "stopped" | "failed";
            /** @enum {string|null} */
            failure: "timeout" | "provider_error" | "invalid_output" | null;
            /** @description 본인에게는 원문, 감사자에게는 가린 글 */
            question: string;
            redactions: {
                [key: string]: number;
            };
            context: components["schemas"]["ChatContextChipDto"][];
            steps: components["schemas"]["ChatStepDto"][];
            /** @description 진행 중일 때 지금까지의 글(인용 토큰 포함) */
            draftText: string | null;
            answer: components["schemas"]["ChatAnswerDto"] | null;
            technologyFacts: components["schemas"]["ChatTechnologyFactDto"][];
            verifiedRate: number | null;
            limitReached: boolean;
            /** @enum {string|null} */
            feedback: "helpful" | "not_helpful" | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            finishedAt: string | null;
        };
        ChatAnswerEventDto: {
            /** @enum {string} */
            type: "answer";
            turn: components["schemas"]["ChatTurnDto"];
        };
        ChatErrorEventDto: {
            /** @enum {string} */
            type: "error";
            /** @enum {string} */
            failure: "timeout" | "provider_error" | "invalid_output";
            message: string;
        };
        ChatContextInputDto: {
            /** @enum {string} */
            kind: "artifact" | "project" | "system" | "advice";
            ref: string;
        };
        AskChatDto: {
            /** Format: uuid */
            conversationId?: string;
            question: string;
            context?: components["schemas"]["ChatContextInputDto"][];
        };
        ChatFeedbackDto: {
            /** @enum {string|null} */
            value: "helpful" | "not_helpful" | null;
        };
        ConversationSummaryDto: {
            /** Format: uuid */
            id: string;
            title: string;
            turnCount: number;
            /** Format: date-time */
            lastTurnAt: string;
            /** @description 진행 중 질문이 있는지 */
            streaming: boolean;
            /** @description 질문이 30개를 넘어 새 대화를 권함(FR-018) */
            long: boolean;
        };
        ChatUsageDto: {
            todayUsed: number;
            dailyLimit: number;
            /**
             * Format: date-time
             * @description 다음 KST 자정
             */
            resetsAt: string;
        };
        ConversationPageDto: {
            items: components["schemas"]["ConversationSummaryDto"][];
            usage: components["schemas"]["ChatUsageDto"];
        };
        ConversationDto: {
            /** Format: uuid */
            id: string;
            title: string;
            turnCount: number;
            /** Format: date-time */
            lastTurnAt: string;
            /** @description 진행 중 질문이 있는지 */
            streaming: boolean;
            /** @description 질문이 30개를 넘어 새 대화를 권함(FR-018) */
            long: boolean;
            archived: boolean;
            turns: components["schemas"]["ChatTurnDto"][];
        };
        ProposalAdrPreviewDto: {
            title: string;
            /** @enum {string} */
            area: "AA" | "TA" | "DA";
            divisionCodes: string[];
            projectCode: string | null;
            systemIds: string[];
            context: string;
            options: components["schemas"]["AdrPreviewOptionDto"][];
            decision: string;
            grounds: string[];
            claimKeys: string[];
            /** @description 기준 확정판 번호 */
            release: number;
            /** @description 이 결정에서 이미 만든 ADR 초안 */
            existing: components["schemas"]["CreatedAdrDraftDto"][];
        };
        ProposalAdrDraftDto: {
            title: string;
            /** @enum {string} */
            area: "AA" | "TA" | "DA";
            divisionCodes: string[];
            projectCode: string | null;
            systemIds: string[];
            context: string;
            options: components["schemas"]["AdrPreviewOptionDto"][];
            decision: string;
            grounds: string[];
            claimKeys: string[];
            /** @description 기준 확정판 번호 */
            release: number;
        };
        ProposalDocumentDto: {
            /** Format: uuid */
            id: string;
            title: string;
            kind: string;
            revision: number;
            /** @enum {string} */
            sendMode: "original" | "masked_text";
        };
        ProposalRequirementDto: {
            id: string;
            title: string;
            page: number | null;
            technical: boolean;
            /** @enum {string} */
            source: "rfp" | "principle";
            /** @description 승인된 대응 전략이 있는 요구사항 원칙 인용(061, 예: PRN-TA-0001@v1) */
            response: string | null;
        };
        ProposalConcernDto: {
            key: string;
            title: string;
            requirementIds: string[];
        };
        ProposalCitationDto: {
            ref: string;
            /** @enum {string} */
            verdict: "verified" | "superseded" | "removed";
            title: string | null;
            /** @description 이 프로젝트·고객사 밖 기록(참고 사례) */
            reference: boolean;
        };
        ProposalAdrRefDto: {
            code: string;
            versionNo: number;
        };
        ProposalDecisionDto: {
            key: string;
            title: string;
            decision: string;
            alternatives: string[];
            rationale: string;
            citations: components["schemas"]["ProposalCitationDto"][];
            /** @description 060 이 결정에서 만든 ADR 초안 */
            adrs: components["schemas"]["ProposalAdrRefDto"][];
        };
        ProposalAssumptionDto: {
            key: string;
            statement: string;
        };
        ProposalQuestionDto: {
            key: string;
            question: string;
            affects: string[];
        };
        ProposalOutlineDto: {
            summary: string;
            requirements: components["schemas"]["ProposalRequirementDto"][];
            concerns: components["schemas"]["ProposalConcernDto"][];
            decisions: components["schemas"]["ProposalDecisionDto"][];
            assumptions: components["schemas"]["ProposalAssumptionDto"][];
            questions: components["schemas"]["ProposalQuestionDto"][];
        };
        ProposalTechnologyDto: {
            name: string;
            version?: string;
        };
        ProposalSectionDto: {
            key: string;
            position: number;
            revision: number;
            title: string;
            /** @description 마크다운. 인용 토큰 ⟦…⟧이 들어 있다 */
            body: string;
            /** @enum {string} */
            status: "writing" | "ready" | "failed";
            failure: string | null;
            instruction: string | null;
            requirementIds: string[];
            technologies: components["schemas"]["ProposalTechnologyDto"][];
            citations: components["schemas"]["ProposalCitationDto"][];
            /** @description 다시 쓰기가 실패해 앞 판을 보여 주는지 */
            fallback: boolean;
            /** Format: date-time */
            createdAt: string;
        };
        ProposalMatrixRowDto: {
            requirementId: string;
            title: string;
            /** @enum {string} */
            status: "met" | "partial" | "unmet" | "out_of_scope";
            sectionKey: string | null;
            note: string;
        };
        ProposalMatrixCountsDto: {
            met: number;
            partial: number;
            unmet: number;
            out_of_scope: number;
        };
        ProposalFindingDto: {
            key: string;
            /** @enum {string} */
            kind: "baseline_conflict" | "principle_conflict" | "adr_conflict" | "solution_conflict" | "uncovered" | "unsupported_fact";
            sectionKey: string | null;
            quote: string | null;
            message: string;
            citation: string | null;
            exceptionAdr: string | null;
        };
        /** @enum {string} */
        ProposalItemStatus: "open" | "confirmed" | "changed" | "rejected" | "answered" | "dropped";
        ProposalItemDto: {
            /** @description A-n 또는 Q-n */
            key: string;
            /** @enum {string} */
            kind: "assumption" | "question";
            /** @description 골격의 가정·질문 원문 */
            text: string;
            status: components["schemas"]["ProposalItemStatus"];
            /** @description 바뀜: 새 내용, 틀림: 이유, 답함: 고객 답 */
            content: string | null;
            /** Format: uuid */
            documentId: string | null;
            note: string | null;
            /** @description 본문에 아직 반영하지 않은 바뀜 */
            pending: boolean;
            /** @description 기댄 장(가정) 또는 영향 장(질문) */
            sections: string[];
            /** Format: date-time */
            updatedAt: string | null;
        };
        ProposalReleaseWarningsDto: {
            openAssumptions: number;
            openQuestions: number;
            unmet: number;
            conflicts: number;
            failedSections: number;
        };
        ProposalReleaseDto: {
            number: number;
            note: string;
            /** Format: date-time */
            createdAt: string;
            finalizedBy: string | null;
            warnings: components["schemas"]["ProposalReleaseWarningsDto"];
            warningTotal: number;
        };
        ProposalViewDto: {
            /** Format: uuid */
            requestId: string;
            /** @enum {string} */
            status: "queued" | "scoping" | "awaiting_scope" | "researching" | "verifying" | "completed" | "failed" | "canceled";
            /** Format: uuid */
            projectId: string | null;
            projectKey: string | null;
            projectName: string | null;
            strategyNote: string;
            documents: components["schemas"]["ProposalDocumentDto"][];
            outline: components["schemas"]["ProposalOutlineDto"] | null;
            sections: components["schemas"]["ProposalSectionDto"][];
            matrix: components["schemas"]["ProposalMatrixRowDto"][];
            matrixCounts: components["schemas"]["ProposalMatrixCountsDto"];
            findings: components["schemas"]["ProposalFindingDto"][];
            /** Format: date-time */
            checkedAt: string | null;
            /** @description 056 가정·질문 상태 */
            items: components["schemas"]["ProposalItemDto"][];
            /** @description 056 반영 대기 항목 수 */
            pendingCount: number;
            /** @description 056 확정판(최신 먼저) */
            releases: components["schemas"]["ProposalReleaseDto"][];
            /** @description 확정판을 보고 있으면 그 판 */
            release: components["schemas"]["ProposalReleaseDto"] | null;
            /** @description 장을 다시 쓸 수 있는지(확정판 보기는 늘 false) */
            canRewrite: boolean;
            /** @description 060 결정을 ADR 초안으로 옮길 수 있는가(확정판 있음, ADR 작성 권한) */
            canDraftAdr: boolean;
        };
        ProposalUpdateItemDto: {
            status: components["schemas"]["ProposalItemStatus"];
            content?: string | null;
            /**
             * Format: uuid
             * @description 근거 프로젝트 문서
             */
            documentId?: string | null;
            note?: string | null;
        };
        ProposalApplyPreviewItemDto: {
            key: string;
            /** @enum {string} */
            kind: "assumption" | "question";
            text: string;
            status: components["schemas"]["ProposalItemStatus"];
            content: string | null;
            sections: string[];
        };
        ProposalSectionRefDto: {
            key: string;
            title: string;
        };
        ProposalApplyPreviewDto: {
            items: components["schemas"]["ProposalApplyPreviewItemDto"][];
            /** @description 항목들이 걸린 장(미리 고른 값) */
            suggested: string[];
            sections: components["schemas"]["ProposalSectionRefDto"][];
            /** @description 쓰는 중인 장이 있으면 반영할 수 없다 */
            writing: boolean;
        };
        ProposalApplyFollowupDto: {
            /** @description 다시 쓸 장 키 */
            sections: string[];
            /** @description 덧붙일 지시 */
            instruction?: string;
        };
        ProposalRevisionRefDto: {
            key: string;
            revision: number;
        };
        ProposalApplyStartedDto: {
            items: string[];
            sections: components["schemas"]["ProposalRevisionRefDto"][];
        };
        ProposalSuggestFollowupDto: {
            document: components["schemas"]["AttachmentUseDto"];
        };
        ProposalSuggestedDocumentDto: {
            /** Format: uuid */
            id: string;
            title: string;
        };
        ProposalFollowupSuggestionDto: {
            key: string;
            text: string;
            status: components["schemas"]["ProposalItemStatus"];
            content: string | null;
            page: number | null;
            quote: string;
        };
        ProposalFollowupSuggestionsDto: {
            document: components["schemas"]["ProposalSuggestedDocumentDto"];
            suggestions: components["schemas"]["ProposalFollowupSuggestionDto"][];
        };
        ProposalCreateReleaseDto: {
            note?: string;
            /** @description 경고(미확인 가정·미대응 등)를 보고 확정함 */
            acknowledgedWarnings?: boolean;
        };
        ProposalCompareSectionDto: {
            key: string;
            title: string;
            from: number | null;
            to: number | null;
            changed: boolean;
        };
        ProposalCompareItemDto: {
            key: string;
            from: components["schemas"]["ProposalItemStatus"];
            to: components["schemas"]["ProposalItemStatus"];
            contentChanged: boolean;
        };
        ProposalCompareMatrixDto: {
            requirementId: string;
            title: string;
            from: string | null;
            to: string | null;
        };
        ProposalComparisonDto: {
            from: number | null;
            /** @description null = 지금 초안 */
            to: number | null;
            sections: components["schemas"]["ProposalCompareSectionDto"][];
            items: components["schemas"]["ProposalCompareItemDto"][];
            matrix: components["schemas"]["ProposalCompareMatrixDto"][];
        };
        RewriteSectionDto: {
            /** @description 고쳐 쓸 방향 */
            instruction?: string;
        };
        RewriteStartedDto: {
            key: string;
            revision: number;
        };
        OutlineRowDto: {
            /** @description 목차 안에서 겹치지 않는 줄 id */
            id: string;
            /** @description 1 장 · 2 절 · 3 항 */
            level: number;
            title: string;
            /** @description 작성 요지 */
            gist: string;
            /** @description RFP가 정한 목차 그대로인 줄 */
            fromRfp: boolean;
            /** @description 여기서 다루는 원칙 코드 */
            principles: string[];
        };
        OutlinePrincipleDto: {
            code: string;
            area: components["schemas"]["ArchitectArea"];
            name: string;
            /** @description 이름 맨 앞 [번호] */
            requirementId: string | null;
            status: components["schemas"]["VersionStatus"];
        };
        OutlinePageDto: {
            /** @description 장표 소주제 */
            topic: string;
            lines: string[];
        };
        OutlineContentDto: {
            rowId: string;
            /** @description 저장할 때 If-Match로 보낸다. 내용이 없던 줄은 "0" */
            etag: string;
            /**
             * @description running이면 AI가 쓰는 중
             * @enum {string}
             */
            status: "running" | "ready" | "failed";
            catchphrase: string;
            pages: components["schemas"]["OutlinePageDto"][];
            /** @description AI가 다시 쓰기 전 내용으로 되돌릴 수 있는지 */
            canUndo: boolean;
        };
        OutlineDraftDto: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            status: "running" | "ready" | "failed";
            rows: components["schemas"]["OutlineRowDto"][];
            /** @description 사람이 정하거나 확인할 점 */
            notes: string[];
            /** @description RFP에서 정해진 제안서 목차를 찾았는지 */
            tocFound: boolean;
            documentTitle: string | null;
            /** Format: date-time */
            startedAt: string;
        };
        ProjectOutlineDto: {
            canEdit: boolean;
            /** @description 저장할 때 If-Match로 보낸다 */
            etag: string;
            rows: components["schemas"]["OutlineRowDto"][];
            /** Format: date-time */
            updatedAt: string | null;
            updatedBy: string | null;
            /** @description 이 프로젝트 원칙 중 볼 수 있는 것(초안 포함) */
            principles: components["schemas"]["OutlinePrincipleDto"][];
            /** @description 줄마다의 캐치프레이즈와 장표. 쓴 적 없는 줄은 없다 */
            contents: components["schemas"]["OutlineContentDto"][];
            /** @description AI 초안(고칠 수 있는 사람만) */
            draft: components["schemas"]["OutlineDraftDto"] | null;
        };
        SaveOutlineDto: {
            rows: components["schemas"]["OutlineRowDto"][];
            /**
             * Format: uuid
             * @description 적용한 AI 초안. 저장하면서 지운다
             */
            draftId?: string;
        };
        SavedOutlineDto: {
            etag: string;
        };
        OutlineDocumentDto: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            sendMode: "original" | "masked_text";
            confirmedUnmasked: boolean;
        };
        StartOutlineDraftDto: {
            /** @description 읽을 RFP(프로젝트 문서). 없으면 기본 목차 */
            document?: components["schemas"]["OutlineDocumentDto"];
            instruction?: string;
        };
        StartedOutlineDraftDto: {
            /** Format: uuid */
            id: string;
        };
        StartOutlineContentDto: {
            /** @description 쓸 목차 줄 id */
            rowIds: string[];
            instruction?: string;
        };
        StartedOutlineContentDto: {
            /** @description AI가 쓰기 시작한 줄 */
            rowIds: string[];
        };
        SaveOutlineContentDto: {
            /** @description 캐치프레이즈 */
            catchphrase: string;
            /** @description 장표 */
            pages: components["schemas"]["OutlinePageDto"][];
        };
        ProposalChapterDto: {
            id: string;
            title: string;
            /** @description 끝 항목마다의 장표 수. 0이면 아직 안 씀 */
            items: number[];
        };
        ProposalSummaryDto: {
            /** Format: uuid */
            projectId: string;
            code: string;
            name: string;
            division: components["schemas"]["DivisionCode"];
            divisionName: string;
            clientName: string | null;
            /** @description 끝난 프로젝트 */
            closed: boolean;
            canEdit: boolean;
            /** @description 목차를 저장한 적이 있는지 */
            started: boolean;
            chapters: components["schemas"]["ProposalChapterDto"][];
            /** @description 목차에 들어간 원칙(볼 수 있는 것) */
            placed: number;
            /** @description 이 프로젝트 원칙(볼 수 있는 것) */
            principles: number;
            /** Format: date-time */
            updatedAt: string | null;
            updatedBy: string | null;
        };
        ProposalShelfDto: {
            items: components["schemas"]["ProposalSummaryDto"][];
            total: number;
            page: number;
            limit: number;
        };
        CmpGroundDto: {
            code: string;
            versionNo: number;
            itemNo?: number;
            /** @description 예: BSL-TA-0003@v2 #7 */
            label: string;
            title: string | null;
            latestVersionNo: number | null;
            retired: boolean;
        };
        TemplateItemDto: {
            no: number;
            question: string;
            guide: string | null;
            required: boolean;
            evidenceRequired: boolean;
            /** @enum {string|null} */
            area: "AA" | "TA" | "DA" | null;
            grounds: components["schemas"]["CmpGroundDto"][];
            groundChanged: boolean;
        };
        TemplateVersionDto: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            templateId: string;
            versionNo: number;
            passThreshold: number;
            /** Format: date-time */
            createdAt: string;
            items: components["schemas"]["TemplateItemDto"][];
        };
        CmpStageDto: {
            order: number;
            name: string;
            /** @enum {string|null} */
            area: "AA" | "TA" | "DA" | null;
        };
        ApprovalLineDto: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            templateId: string;
            versionNo: number;
            stages: components["schemas"]["CmpStageDto"][];
        };
        TemplateVersionNoDto: {
            versionNo: number;
            /** Format: date-time */
            createdAt: string;
        };
        TemplateDto: {
            /** Format: uuid */
            id: string;
            name: string;
            description: string | null;
            active: boolean;
            version: components["schemas"]["TemplateVersionDto"];
            approvalLine: components["schemas"]["ApprovalLineDto"];
            groundChanged: boolean;
            versions: components["schemas"]["TemplateVersionNoDto"][];
        };
        CmpGroundRefDto: {
            /** @description PRN-·BSL- 코드 */
            code: string;
            versionNo: number;
            /** @description 기준선 항목 번호 */
            itemNo?: number;
        };
        TemplateItemInputDto: {
            /** @description 기존 항목이면 번호 유지, 새 항목은 생략 */
            no?: number;
            question: string;
            guide?: string | null;
            required: boolean;
            evidenceRequired: boolean;
            /** @enum {string|null} */
            area?: "AA" | "TA" | "DA" | null;
            grounds?: components["schemas"]["CmpGroundRefDto"][];
        };
        CmpStageInputDto: {
            name: string;
            /** @enum {string|null} */
            area: "AA" | "TA" | "DA" | null;
        };
        CreateTemplateDto: {
            name: string;
            description?: string | null;
            items: components["schemas"]["TemplateItemInputDto"][];
            /** @default 900 */
            passThreshold: number;
            stages: components["schemas"]["CmpStageInputDto"][];
        };
        UpdateTemplateDto: {
            name?: string;
            description?: string | null;
            /** @description false면 사용 중지(삭제는 없음) */
            active?: boolean;
        };
        PublishTemplateDto: {
            items: components["schemas"]["TemplateItemInputDto"][];
            passThreshold?: number;
        };
        PublishLineDto: {
            stages: components["schemas"]["CmpStageInputDto"][];
        };
        CampaignTemplateRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
            /** @description 시작 시 고정 */
            versionNo: number | null;
        };
        CampaignTargetDto: {
            /** Format: uuid */
            systemId: string;
            systemName: string;
            /** Format: uuid */
            assessorId: string;
            assessorName: string;
            /** Format: uuid */
            selfCheckerId: string | null;
            selfCheckerName: string | null;
            assessmentCode: string | null;
        };
        CampaignDto: {
            /** Format: uuid */
            id: string;
            name: string;
            /** Format: date */
            dueOn: string;
            /** @enum {string} */
            status: "draft" | "open" | "closed";
            template: components["schemas"]["CampaignTemplateRefDto"];
            divisionCodes: string[];
            /** @description 목록 응답에서는 비어 있다(targetCount로 수를 본다) */
            targets: components["schemas"]["CampaignTargetDto"][];
            /** @description 대상 시스템 수 */
            targetCount: number;
            /** @description 단계별 건수 */
            progress: {
                [key: string]: number;
            };
            /** Format: date-time */
            startedAt: string | null;
            /** Format: date-time */
            closedAt: string | null;
            canManage: boolean;
        };
        TargetInputDto: {
            /** Format: uuid */
            systemId: string;
            /** Format: uuid */
            assessorId: string;
            /** Format: uuid */
            selfCheckerId?: string | null;
        };
        CampaignInputDto: {
            name?: string;
            /** Format: date */
            dueOn?: string;
            /** Format: uuid */
            templateId?: string;
            divisionCodes?: string[];
            /** @description 준비 중에만 전체 교체 */
            targets?: components["schemas"]["TargetInputDto"][];
        };
        AssigneeOptionDto: {
            /** Format: uuid */
            systemId: string;
            systemName: string;
            division: string;
            active: boolean;
            architects: components["schemas"]["UserRefDto"][];
            delivery: components["schemas"]["UserRefDto"][];
            defaultAssessorId: string | null;
            defaultSelfCheckerId: string | null;
        };
        DivisionPeopleDto: {
            division: string;
            architects: components["schemas"]["UserRefDto"][];
            delivery: components["schemas"]["UserRefDto"][];
        };
        TargetSystemOptionDto: {
            /** Format: uuid */
            systemId: string;
            systemName: string;
            division: string;
            active: boolean;
            defaultAssessorId: string | null;
            defaultSelfCheckerId: string | null;
        };
        TargetOptionsDto: {
            /** @description 부문별 아키텍트(평가 담당)·수행팀(자가 점검 담당) */
            people: components["schemas"]["DivisionPeopleDto"][];
            /** @description 대상 부문의 사용 중 시스템 + 이미 대상인 시스템 */
            systems: components["schemas"]["TargetSystemOptionDto"][];
        };
        StartCreatedDto: {
            systemId: string;
            code: string;
        };
        StartSkippedDto: {
            systemId: string;
            code: string;
            /** @enum {string} */
            reason: "exists" | "inactive";
        };
        StartResultDto: {
            created: components["schemas"]["StartCreatedDto"][];
            skipped: components["schemas"]["StartSkippedDto"][];
        };
        AddTargetsDto: {
            targets: components["schemas"]["TargetInputDto"][];
        };
        ProgressSystemDto: {
            id: string;
            name: string;
            division: string;
            /** @description 병합 전 이름 */
            originalName: string | null;
        };
        ProgressCampaignDto: {
            id: string;
            name: string;
            /** Format: date */
            dueOn: string;
        };
        CmpStageProgressDto: {
            order: number;
            name: string;
            /** @enum {string|null} */
            area: "AA" | "TA" | "DA" | null;
            reviewer: components["schemas"]["UserRefDto"] | null;
            /** @enum {string} */
            decision: "pending" | "approved" | "rejected" | "waiting";
            /** Format: date-time */
            decidedAt: string | null;
            /** @description 결재 의견(전체 열람자에게만) */
            comment?: string | null;
        };
        ActionCountsDto: {
            open: number;
            total: number;
        };
        AssessmentListItemDto: {
            code: string;
            title: string;
            versionNo: number;
            system: components["schemas"]["ProgressSystemDto"];
            /** @description null = 수시 */
            campaign: components["schemas"]["ProgressCampaignDto"] | null;
            /** @enum {string} */
            stage: "draft" | "self_submitted" | "in_review" | "approved" | "waived" | "rejected" | "superseded" | "discarded";
            currentStage: number | null;
            stageCount: number;
            stages: components["schemas"]["CmpStageProgressDto"][];
            rate: number | null;
            /** @enum {string|null} */
            grade: "compliant" | "partial" | "noncompliant" | null;
            exceptionCount: number;
            needsReview: boolean;
            overdue: boolean;
            actionCounts: components["schemas"]["ActionCountsDto"];
            /** @description 시정 완료(FR-036) */
            actionsDone: boolean;
            /** Format: date-time */
            updatedAt: string;
            /** @description 전체 내용을 볼 수 있는지(영업이면 false) */
            full: boolean;
        };
        AssessmentPageDto: {
            items: components["schemas"]["AssessmentListItemDto"][];
            total: number;
            page: number;
            limit: number;
        };
        CreateAdhocDto: {
            /** Format: uuid */
            systemId: string;
            /** Format: uuid */
            templateId: string;
            /** Format: uuid */
            selfCheckerId?: string | null;
            title?: string;
        };
        CreatedAssessmentDto: {
            code: string;
        };
        CmpTechnologyRefDto: {
            id: string;
            name: string;
        };
        CmpLinkDto: {
            name: string;
            url: string;
        };
        CitationViewDto: {
            code: string;
            versionNo: number;
            /** @enum {string} */
            target: "version" | "checklist" | "finding";
            no?: number;
            /** @description REV-0012@v1 F-2 */
            label: string;
            title: string | null;
            retired: boolean;
            /** @description 지적사항 현재 상태 */
            currentStatus: string | null;
            /** @description 체크리스트 응답 */
            answer: string | null;
            severity: string | null;
        };
        SelfCheckViewDto: {
            /** @enum {string|null} */
            answer: "met" | "unmet" | "na" | null;
            note: string;
            links: components["schemas"]["CmpLinkDto"][];
            citations: components["schemas"]["CitationViewDto"][];
        };
        JudgmentViewDto: {
            /** @enum {string|null} */
            value: "compliant" | "noncompliant" | "exception" | "na" | null;
            note: string;
            citations: components["schemas"]["CitationViewDto"][];
        };
        ExceptionViewDto: {
            /** @enum {string} */
            kind: "adr" | "own";
            /** @description ADR-0046@v2 */
            adr?: string;
            reason?: string;
            /** Format: date */
            expiresOn?: string;
        };
        PrefillDto: {
            from: string;
            expired: boolean;
        };
        AssessmentItemDto: {
            key: string;
            /** @enum {string} */
            kind: "template" | "baseline";
            question: string;
            guide: string | null;
            required: boolean;
            evidenceRequired: boolean;
            /** @enum {string|null} */
            area: "AA" | "TA" | "DA" | null;
            grounds: components["schemas"]["CmpGroundDto"][];
            technology: components["schemas"]["CmpTechnologyRefDto"] | null;
            /** @enum {string|null} */
            level: "prohibited" | "sunset" | null;
            versionLabel: string | null;
            /** @description 예외 후보 ADR-0046@v2 */
            adrCandidate: string | null;
            self: components["schemas"]["SelfCheckViewDto"];
            judgment: components["schemas"]["JudgmentViewDto"];
            exception: components["schemas"]["ExceptionViewDto"] | null;
            differs: boolean;
            groundChanged: boolean;
            prefill: components["schemas"]["PrefillDto"] | null;
        };
        AssessmentTechnologyDto: {
            id: string;
            name: string;
            /** @enum {string} */
            source: "adr" | "review" | "manual";
            from: string | null;
        };
        RemovedTechnologyDto: {
            id: string;
            name: string;
            reason: string;
        };
        TemplateRefDto: {
            id: string;
            name: string;
            versionNo: number;
        };
        SelfCheckStateDto: {
            /** Format: date-time */
            submittedAt: string | null;
            submittedBy: components["schemas"]["UserRefDto"] | null;
            byArchitect: boolean;
            /** @description 자가 점검 담당이 있어 제출이 필요한지 */
            required: boolean;
        };
        CountsDto: {
            compliant: number;
            noncompliant: number;
            exception: number;
            na: number;
            total: number;
        };
        ScoreDto: {
            /** @description 천분율(875 = 87.5%) */
            rate: number | null;
            /** @enum {string|null} */
            grade: "compliant" | "partial" | "noncompliant" | null;
            counts: components["schemas"]["CountsDto"];
            passThreshold: number;
        };
        EditableDto: {
            selfCheck: boolean;
            judgment: boolean;
        };
        AssessmentVersionDto: {
            code: string;
            versionNo: number;
            status: string;
            title: string;
            citation: string;
            items: components["schemas"]["AssessmentItemDto"][];
            technologies: components["schemas"]["AssessmentTechnologyDto"][];
            removedTechnologies: components["schemas"]["RemovedTechnologyDto"][];
            template: components["schemas"]["TemplateRefDto"];
            approvalLine: components["schemas"]["ApprovalLineDto"];
            selfCheck: components["schemas"]["SelfCheckStateDto"];
            score: components["schemas"]["ScoreDto"];
            /** Format: date-time */
            needsReviewSince: string | null;
            needsReviewCauses: string[];
            etag: string;
            editable: components["schemas"]["EditableDto"];
        };
        VersionSummaryDto: {
            versionNo: number;
            status: string;
            approvedAt: string | null;
        };
        ExceptionRowDto: {
            assessmentCode: string;
            versionNo: number | null;
            itemKey: string;
            /** @enum {string} */
            kind: "adr" | "own";
            adr: string | null;
            /** @description 영업 응답에는 없음 */
            reason: string | null;
            /** Format: date */
            expiresOn: string | null;
            valid: boolean;
            expiringSoon: boolean;
        };
        AssessmentPermissionsDto: {
            selfCheck: boolean;
            judge: boolean;
            request: boolean;
            manageRequest: boolean;
            decide: boolean;
            addAction: boolean;
            revise: boolean;
            discard: boolean;
            reassign: boolean;
            clearNeedsReview: boolean;
            export: boolean;
        };
        AssessmentDetailDto: {
            code: string;
            title: string;
            versionNo: number;
            system: components["schemas"]["ProgressSystemDto"];
            /** @description null = 수시 */
            campaign: components["schemas"]["ProgressCampaignDto"] | null;
            /** @enum {string} */
            stage: "draft" | "self_submitted" | "in_review" | "approved" | "waived" | "rejected" | "superseded" | "discarded";
            currentStage: number | null;
            stageCount: number;
            stages: components["schemas"]["CmpStageProgressDto"][];
            rate: number | null;
            /** @enum {string|null} */
            grade: "compliant" | "partial" | "noncompliant" | null;
            exceptionCount: number;
            needsReview: boolean;
            overdue: boolean;
            actionCounts: components["schemas"]["ActionCountsDto"];
            /** @description 시정 완료(FR-036) */
            actionsDone: boolean;
            /** Format: date-time */
            updatedAt: string;
            /** @enum {string} */
            kind: "detail" | "progress";
            assessor?: components["schemas"]["UserRefDto"];
            selfChecker?: components["schemas"]["UserRefDto"] | null;
            version?: components["schemas"]["AssessmentVersionDto"];
            latestVersionNo?: number;
            versions?: components["schemas"]["VersionSummaryDto"][];
            exceptions?: components["schemas"]["ExceptionRowDto"][];
            permissions?: components["schemas"]["AssessmentPermissionsDto"];
        };
        AssigneesDto: {
            /** Format: uuid */
            assessorId?: string;
            /** Format: uuid */
            selfCheckerId?: string | null;
        };
        CitationRefDto: {
            code: string;
            versionNo: number;
            /** @enum {string} */
            target: "version" | "checklist" | "finding";
            /** @description checklist C-n · finding F-n */
            no?: number;
        };
        SelfCheckInputDto: {
            /** @enum {string|null} */
            answer: "met" | "unmet" | "na" | null;
            note?: string;
            links?: components["schemas"]["CmpLinkDto"][];
            citations?: components["schemas"]["CitationRefDto"][];
        };
        SelfItemInputDto: {
            key: string;
            self: components["schemas"]["SelfCheckInputDto"];
        };
        TechnologyRemoveDto: {
            /** Format: uuid */
            technologyId: string;
            reason: string;
        };
        TechnologyChangeDto: {
            add?: string[];
            remove?: components["schemas"]["TechnologyRemoveDto"][];
        };
        SaveSelfCheckDto: {
            items?: components["schemas"]["SelfItemInputDto"][];
            technologies?: components["schemas"]["TechnologyChangeDto"];
        };
        ReturnSelfCheckDto: {
            reason: string;
        };
        JudgmentInputDto: {
            /** @enum {string|null} */
            value: "compliant" | "noncompliant" | "exception" | "na" | null;
            note?: string;
            citations?: components["schemas"]["CitationRefDto"][];
        };
        ExceptionInputDto: {
            /** @enum {string} */
            kind: "adr" | "own";
            /** @description kind = adr */
            adr?: components["schemas"]["CitationRefDto"];
            /** @description kind = own */
            reason?: string;
            /**
             * Format: date
             * @description kind = own, 승인일 + 12개월 이내
             */
            expiresOn?: string;
        };
        JudgmentItemInputDto: {
            key: string;
            judgment?: components["schemas"]["JudgmentInputDto"];
            /** @description 판정 exception일 때 필수, null이면 지움 */
            exception?: components["schemas"]["ExceptionInputDto"] | null;
        };
        SaveJudgmentDto: {
            items?: components["schemas"]["JudgmentItemInputDto"][];
            technologies?: components["schemas"]["TechnologyChangeDto"];
        };
        EvidenceChecklistDto: {
            /** @description REV-0012@v1 C-3 */
            citation: string;
            code: string;
            versionNo: number;
            no: number;
            gate: string;
            question: string;
            /** @enum {string|null} */
            answer: "met" | "unmet" | "na" | null;
            note: string;
            /** @description 같은 근거의 다른 버전 응답 */
            otherVersion: boolean;
        };
        EvidenceFindingDto: {
            /** @description REV-0012@v1 F-2 */
            citation: string;
            code: string;
            versionNo: number;
            no: number;
            title: string;
            /** @enum {string} */
            severity: "high" | "medium" | "low";
            /** @enum {string} */
            status: "open" | "resolved" | "closed" | "accepted";
        };
        EvidenceAdrDto: {
            /** @description ADR-0046@v2 */
            citation: string;
            code: string;
            versionNo: number;
            title: string;
            exceptionReason: string | null;
        };
        PreviousExceptionDto: {
            from: string;
            /** @enum {string} */
            kind: "adr" | "own";
            adr: string | null;
            /** Format: date */
            expiresOn: string | null;
            expired: boolean;
        };
        EvidenceCandidatesDto: {
            key: string;
            checklist: components["schemas"]["EvidenceChecklistDto"][];
            findings: components["schemas"]["EvidenceFindingDto"][];
            adrs: components["schemas"]["EvidenceAdrDto"][];
            previousException: components["schemas"]["PreviousExceptionDto"] | null;
        };
        CmpReadinessItemDto: {
            code: string;
            message: string;
            itemKeys?: string[];
        };
        RequirementDto: {
            key: string;
            label: string;
            /** @enum {string} */
            area: "AA" | "TA" | "DA";
            divisions: string[];
        };
        AssessmentReadinessDto: {
            problems: components["schemas"]["CmpReadinessItemDto"][];
            warnings: components["schemas"]["CmpReadinessItemDto"][];
            score: components["schemas"]["ScoreDto"];
            requirements: components["schemas"]["RequirementDto"][];
        };
        CmpStageCandidatesDto: {
            order: number;
            name: string;
            /** @enum {string|null} */
            area: "AA" | "TA" | "DA" | null;
            candidates: components["schemas"]["UserRefDto"][];
        };
        CmpStageAssignmentDto: {
            order: number;
            /** Format: uuid */
            userId: string;
        };
        CmpRequestStagesDto: {
            stages: components["schemas"]["CmpStageAssignmentDto"][];
        };
        CmpReplaceReviewerDto: {
            /** Format: uuid */
            userId: string;
        };
        CmpDecideDto: {
            /** @enum {string} */
            decision: "approve" | "reject";
            /** @description reject면 10자 이상 필수 */
            comment?: string;
            /** @description 해결 안 된 댓글이 있어도 승인 */
            acknowledgeUnresolved?: boolean;
        };
        CompareSideDto: {
            citation: string;
            score: components["schemas"]["ScoreDto"];
        };
        CompareItemDto: {
            key: string;
            question: string;
            before: string | null;
            after: string | null;
            /** @enum {string} */
            change: "same" | "changed" | "added" | "removed";
        };
        CompareTechnologiesDto: {
            added: string[];
            removed: string[];
        };
        AssessmentCompareDto: {
            from: components["schemas"]["CompareSideDto"];
            to: components["schemas"]["CompareSideDto"];
            items: components["schemas"]["CompareItemDto"][];
            technologies: components["schemas"]["CompareTechnologiesDto"];
        };
        ExportStampDto: {
            exportedBy: components["schemas"]["UserRefDto"];
            /** Format: date-time */
            exportedAt: string;
            watermark: string;
        };
        RevisedDto: {
            versionNo: number;
            created: boolean;
        };
        ReasonInputDto: {
            reason: string;
        };
        ReviewCompletionInputDto: {
            versionNo: number;
            comment: string;
        };
        ActionEventDto: {
            /** @enum {string} */
            kind: "created" | "updated" | "resolved" | "closed" | "reopened" | "reassigned";
            actor: components["schemas"]["UserRefDto"];
            note: string | null;
            links: components["schemas"]["CmpLinkDto"][];
            /** Format: date-time */
            at: string;
        };
        ActionDto: {
            no: number;
            /** @description CMP-0031@v1 A-1 제목 */
            citation: string;
            title: string;
            body: string;
            itemKeys: string[];
            /** @enum {string} */
            status: "open" | "resolved" | "closed";
            assignee: components["schemas"]["UserRefDto"];
            /** Format: date */
            dueOn: string;
            overdue: boolean;
            createdBy: components["schemas"]["UserRefDto"];
            /** Format: date-time */
            createdAt: string;
            events: components["schemas"]["ActionEventDto"][];
            /** @description 전이 응답에서 평가의 시정 완료 */
            actionsDone?: boolean;
        };
        ActionInputDto: {
            title: string;
            body?: string;
            itemKeys: string[];
            /** Format: uuid */
            assigneeId: string;
            /** Format: date */
            dueOn: string;
        };
        ActionTransitionDto: {
            /** @enum {string} */
            action: "resolve" | "close" | "reopen";
            note?: string;
            links?: components["schemas"]["CmpLinkDto"][];
        };
        GradeCountsDto: {
            compliant: number;
            partial: number;
            noncompliant: number;
            none: number;
        };
        DivisionSummaryDto: {
            division: string;
            progress: {
                [key: string]: number;
            };
            grades: components["schemas"]["GradeCountsDto"];
            averageRate: number | null;
        };
        TopGroundDto: {
            code: string;
            itemNo: number | null;
            label: string;
            title: string | null;
            count: number;
        };
        ActionRowDto: {
            assessmentCode: string;
            no: number;
            /** @description 영업 응답에는 없음 */
            title: string | null;
            /** @enum {string} */
            status: "open" | "resolved" | "closed";
            assignee: components["schemas"]["UserRefDto"] | null;
            /** Format: date */
            dueOn: string;
            overdue: boolean;
        };
        DashboardDto: {
            progress: {
                [key: string]: number;
            };
            total: number;
            incompleteAtClose: number;
            grades: components["schemas"]["GradeCountsDto"];
            averageRate: number | null;
            byDivision: components["schemas"]["DivisionSummaryDto"][];
            topGrounds: components["schemas"]["TopGroundDto"][];
            expiringExceptions: components["schemas"]["ExceptionRowDto"][];
            overdueActions: components["schemas"]["ActionRowDto"][];
        };
        AssessmentProgressDto: {
            code: string;
            title: string;
            versionNo: number;
            system: components["schemas"]["ProgressSystemDto"];
            /** @description null = 수시 */
            campaign: components["schemas"]["ProgressCampaignDto"] | null;
            /** @enum {string} */
            stage: "draft" | "self_submitted" | "in_review" | "approved" | "waived" | "rejected" | "superseded" | "discarded";
            currentStage: number | null;
            stageCount: number;
            stages: components["schemas"]["CmpStageProgressDto"][];
            rate: number | null;
            /** @enum {string|null} */
            grade: "compliant" | "partial" | "noncompliant" | null;
            exceptionCount: number;
            needsReview: boolean;
            overdue: boolean;
            actionCounts: components["schemas"]["ActionCountsDto"];
            /** @description 시정 완료(FR-036) */
            actionsDone: boolean;
            /** Format: date-time */
            updatedAt: string;
        };
        GroundJudgmentDto: {
            assessment: components["schemas"]["AssessmentProgressDto"];
            itemKey: string;
            /** @enum {string} */
            value: "noncompliant" | "exception";
            groundVersionNo: number;
        };
        GroundJudgmentsDto: {
            noncompliant: number;
            exception: number;
            items: components["schemas"]["GroundJudgmentDto"][];
        };
        SystemComplianceDto: {
            system: components["schemas"]["ProgressSystemDto"];
            trend: components["schemas"]["AssessmentProgressDto"][];
            /** @description 진행 중(미승인) 평가 */
            inProgress: components["schemas"]["AssessmentProgressDto"][];
            exceptions: components["schemas"]["ExceptionRowDto"][];
            actions: components["schemas"]["ActionRowDto"][];
        };
        CampaignSummaryDto: {
            campaign: components["schemas"]["CampaignDto"];
            divisions: components["schemas"]["DivisionSummaryDto"][];
            rows: components["schemas"]["AssessmentProgressDto"][];
            stamp: components["schemas"]["ExportStampDto"];
        };
        AdrScopeViewDto: {
            /** @enum {string} */
            kind: "common" | "divisions";
            codes?: string[];
        };
        AdrRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        AdrSummaryDto: {
            code: string;
            title: string;
            /** @enum {string} */
            status: "draft" | "in_review" | "approved" | "rejected" | "waived" | "superseded" | "deprecated" | "proposal" | "superseded_by";
            supersededBy: string | null;
            architectArea: components["schemas"]["ArchitectArea"];
            scope: components["schemas"]["AdrScopeViewDto"];
            /** @description 결정 대안 이름 */
            decision: string | null;
            systems: components["schemas"]["AdrRefDto"][];
            technologies: components["schemas"]["AdrRefDto"][];
            needsReview: boolean;
            hasException: boolean;
            project: components["schemas"]["ProjectRefDto"] | null;
            /** Format: date-time */
            updatedAt: string;
        };
        AdrPageDto: {
            items: components["schemas"]["AdrSummaryDto"][];
            total: number;
            page: number;
            limit: number;
        };
        AdrScopeDto: {
            /** @enum {string} */
            kind: "common" | "divisions" | "clients";
            /** @description kind=divisions일 때 1개 이상 */
            codes?: ("FIN" | "AIR" | "LOG" | "MOB")[];
            /** @description kind=clients일 때 고객사 1개 이상(053) */
            ids?: string[];
        };
        CopyAdrDto: {
            scope: components["schemas"]["AdrScopeDto"];
        };
        CreatedAdrDto: {
            /** @example ADR-0046 */
            code: string;
            proposal: boolean;
        };
        CreateAdrDto: {
            title: string;
            /** @description 주 아키텍처 영역(검토 자격) */
            area: components["schemas"]["ArchitectArea"];
            scope: components["schemas"]["AdrScopeDto"];
            /** @description 007 프로젝트 `{부문}/{코드}` */
            projectCode?: string;
        };
        AdrExportDto: {
            code: string;
            versionNo: number;
        };
        AdrExportResultDto: {
            exportId: string;
            /** Format: date-time */
            exportedAt: string;
            exporter: components["schemas"]["UserRefDto"];
        };
        AdrTimelineEventDto: {
            /** Format: date-time */
            at: string;
            /** @enum {string} */
            kind: "approved" | "superseded" | "deprecated";
            code: string;
            title: string;
            /** @description 승인 사건의 버전 */
            versionNo: number | null;
            /** @description 대체한 ADR 코드 */
            by: string | null;
        };
        AdrGraphNodeDto: {
            /** @description 산출물 코드 또는 기준선 항목 인용 */
            id: string;
            /** @enum {string} */
            kind: "adr" | "principle" | "baseline-item";
            /** @description 볼 권한이 없으면 null */
            title: string | null;
            status: string | null;
            accessible: boolean;
            focus: boolean;
        };
        AdrGraphEdgeDto: {
            from: string;
            to: string;
            /** @enum {string} */
            kind: "supersedes" | "grounds" | "shares-technology";
        };
        AdrGraphDto: {
            nodes: components["schemas"]["AdrGraphNodeDto"][];
            edges: components["schemas"]["AdrGraphEdgeDto"][];
        };
        AdrCodeTitleDto: {
            code: string;
            title: string;
        };
        AdrOptionDto: {
            no: number;
            name: string;
            description: string;
            pros: string[];
            cons: string[];
        };
        AdrDecisionDto: {
            optionNo: number;
            optionName: string;
            rationale: string;
        };
        AdrConsequencesDto: {
            positive: string[];
            negative: string[];
            risks: string[];
        };
        AdrGroundDto: {
            /** @example BSL-TA-0003@v2 #7 */
            citation: string;
            /** @enum {string} */
            kind: "principle" | "baseline-item";
            code: string;
            versionNo: number;
            itemNo: number | null;
            name: string;
            technology: string | null;
            level: components["schemas"]["BaselineLevel"] | null;
            /** @enum {string} */
            state: "current" | "superseded" | "deprecated";
            latestVersionNo: number | null;
        };
        AdrSupersedeDto: {
            code: string;
            versionNo: number;
            title: string;
            status: string;
        };
        AdrExceptionConflictDto: {
            citation: string;
            technology: string;
            level: components["schemas"]["BaselineLevel"];
            division: string;
        };
        AdrExceptionDto: {
            reason: string;
            conflicts: components["schemas"]["AdrExceptionConflictDto"][];
        };
        AdrConflictDto: {
            technology: components["schemas"]["AdrRefDto"];
            /** @example BSL-TA-0003@v2 #7 */
            citation: string;
            /** @enum {string} */
            level: "prohibited" | "sunset";
            versionLabel: string;
            division: components["schemas"]["DivisionCode"];
            /** @example TA · 금융 아키텍트 */
            requirement: string;
            /**
             * @description 검토자 요건 키. 후보의 meets와 같은 값으로 맞춘다
             * @example BSL-TA-0003
             */
            requirementKey: string;
        };
        AdrProblemDto: {
            /** @enum {string} */
            type: "incomplete" | "invalid-supersede" | "baseline-conflict" | "no-grounds" | "no-technologies";
            message: string;
            /** @description false면 경고 */
            blocking: boolean;
        };
        AdrPermissionsDto: {
            edit: boolean;
            requestReview: boolean;
            takeover: boolean;
            returnProposal: boolean;
            manageReview: boolean;
            decide: boolean;
            revise: boolean;
            supersede: boolean;
            deprecate: boolean;
            comment: boolean;
            metadata: boolean;
            export: boolean;
            clearNeedsReview: boolean;
        };
        AdrVersionDto: {
            /** @example ADR-0046 */
            code: string;
            versionNo: number;
            /** @example ADR-0046@v2 */
            citation: string;
            status: components["schemas"]["VersionStatus"];
            /** @enum {string} */
            displayStatus: "draft" | "in_review" | "approved" | "rejected" | "waived" | "superseded" | "deprecated" | "proposal" | "superseded_by";
            /** @description 아키텍트가 넘겨받기 전의 제안 */
            proposal: boolean;
            area: components["schemas"]["ArchitectArea"];
            title: string;
            scope: components["schemas"]["AdrScopeViewDto"];
            context: string;
            drivers: string[];
            options: components["schemas"]["AdrOptionDto"][];
            decision: components["schemas"]["AdrDecisionDto"] | null;
            consequences: components["schemas"]["AdrConsequencesDto"];
            technologies: components["schemas"]["AdrRefDto"][];
            systems: components["schemas"]["AdrRefDto"][];
            grounds: components["schemas"]["AdrGroundDto"][];
            supersedes: components["schemas"]["AdrSupersedeDto"][];
            supersededBy: components["schemas"]["AdrCodeTitleDto"] | null;
            exception: components["schemas"]["AdrExceptionDto"] | null;
            /** @description 작성 중·반려일 때 현재 기준선 대비 어긋남 */
            conformance: components["schemas"]["AdrConflictDto"][];
            problems: components["schemas"]["AdrProblemDto"][];
            needsReview: boolean;
            needsReviewCauses: string[];
            latestApprovedVersionNo: number | null;
            owner: components["schemas"]["UserRefDto"];
            author: components["schemas"]["UserRefDto"];
            editors: components["schemas"]["UserRefDto"][];
            /** Format: date-time */
            approvedAt: string | null;
            /** Format: date-time */
            createdAt: string;
            reviewRequest: components["schemas"]["ReviewRequestDto"] | null;
            unresolvedComments: number;
            etag: string;
            permissions: components["schemas"]["AdrPermissionsDto"];
        };
        AdrHistoryDto: {
            versionNo: number;
            status: components["schemas"]["VersionStatus"];
            author: components["schemas"]["UserRefDto"];
            approvedBy: components["schemas"]["UserRefDto"][];
            /** Format: date-time */
            approvedAt: string | null;
            rejectionReasons: string[];
            /** Format: date-time */
            createdAt: string;
        };
        AdrDetailDto: {
            code: string;
            area: components["schemas"]["ArchitectArea"];
            owner: components["schemas"]["UserRefDto"];
            project: components["schemas"]["ProjectRefDto"] | null;
            /** @enum {string} */
            lifecycle: "active" | "deprecated";
            /** @description 이 ADR을 대체한 ADR */
            supersededBy: string | null;
            /** @description 이 ADR이 대체한 ADR */
            supersededByOthers: components["schemas"]["AdrCodeTitleDto"][];
            current: components["schemas"]["AdrVersionDto"];
            openDraftVersionNo: number | null;
            versions: components["schemas"]["AdrHistoryDto"][];
            referencedBy: components["schemas"]["LinkDto"][];
            terms: components["schemas"]["TaxonomyTermDto"][];
            tags: components["schemas"]["TagDto"][];
            etag: string;
        };
        OptionInputDto: {
            /** @description 기존 대안 번호. 새 대안은 생략 */
            no?: number;
            name: string;
            description?: string;
            pros?: string[];
            cons?: string[];
        };
        DecisionInputDto: {
            /**
             * @description 기존 대안 "no:{번호}", 새 대안 "index:{배열 위치}"
             * @example no:2
             */
            optionKey: string;
            rationale: string;
        };
        ConsequencesDto: {
            positive: string[];
            negative: string[];
            risks: string[];
        };
        EditAdrDraftDto: {
            title: string;
            scope: components["schemas"]["AdrScopeDto"];
            context: string;
            drivers: string[];
            options: components["schemas"]["OptionInputDto"][];
            decision: components["schemas"]["DecisionInputDto"] | null;
            consequences: components["schemas"]["ConsequencesDto"];
            technologyIds: string[];
            systemIds: string[];
            /** @description "PRN-TA-0002@v1" 또는 "BSL-TA-0003@v2 #7" */
            grounds: string[];
            /** @description 대체할 ADR 코드 */
            supersedes: string[];
        };
        ReturnProposalDto: {
            reason: string;
        };
        CitableItemDto: {
            /** @example BSL-TA-0003@v2 #7 */
            citation: string;
            code: string;
            versionNo: number;
            itemNo: number;
            technology: components["schemas"]["AdrRefDto"];
            level: components["schemas"]["BaselineLevel"];
            versionLabel: string;
        };
        GroundCandidateDto: {
            citation: string;
            code: string;
            versionNo: number;
            name: string;
            /** @enum {string} */
            kind: "principle" | "baseline";
            items: components["schemas"]["CitableItemDto"][];
        };
        SupersedeCandidateDto: {
            code: string;
            versionNo: number;
            title: string;
            citation: string;
        };
        AdrRequestReviewDto: {
            reviewerIds: string[];
            /** @description 기준선 어긋남이 있으면 필수(10자 이상) */
            exceptionReason?: string;
        };
        AdrDeprecationDto: {
            reason: string;
            /** @description 대체 ADR */
            replacementCode?: string;
            reviewerIds?: string[];
        };
        AdrClearNeedsReviewDto: {
            reason: string;
        };
        ImportUploadDto: {
            fileName: string;
            /** @enum {string} */
            mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            sizeBytes: number;
        };
        ImportUploadIssuedDto: {
            /** Format: uuid */
            uploadId: string;
            uploadUrl: string;
            /** Format: date-time */
            expiresAt: string;
            /** Format: date-time */
            signedExpiresAt: string;
        };
        ImportPreviewInputDto: {
            /** Format: uuid */
            uploadId: string;
        };
        ImportOptionDto: {
            name: string;
            description: string;
            pros: string[];
            cons: string[];
        };
        ImportPreviewRowDto: {
            adrKey: string;
            row: number;
            title: string;
            /** @enum {string} */
            area: "AA" | "TA" | "DA";
            scopeLabel: string;
            systems: string[];
            technologies: string[];
            context: string;
            drivers: string[];
            options: components["schemas"]["ImportOptionDto"][];
            selectedOptionName: string | null;
            rationale: string;
            consequences: components["schemas"]["AdrConsequencesDto"];
            proposal?: boolean;
        };
        ImportIssueDto: {
            sheet?: string;
            address?: string;
            message: string;
        };
        ImportPreviewDto: {
            items: components["schemas"]["ImportPreviewRowDto"][];
            errors: components["schemas"]["ImportIssueDto"][];
            warnings: components["schemas"]["ImportIssueDto"][];
            /** Format: uuid */
            importId?: string;
            /** Format: date-time */
            expiresAt?: string;
        };
        ImportCommitRowDto: {
            adrKey: string;
            row: number;
            code: string;
            versionNo: number;
            proposal: boolean;
        };
        ReviewSystemRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
            division: string;
        };
        CycleDto: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            systemId: string;
            name: string;
            /** @description 병합으로 이름이 겹치면 "이름 (원래 시스템)" */
            label?: string;
            /** Format: date */
            startsOn: string | null;
            /** Format: date */
            endsOn: string | null;
            /** @enum {string} */
            status: "open" | "closed";
        };
        GateRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        StageProgressDto: {
            order: number;
            name: string;
            area: components["schemas"]["ArchitectArea"] | null;
            reviewer: components["schemas"]["UserRefDto"] | null;
            /** @enum {string} */
            decision: "pending" | "approved" | "rejected" | "waiting";
            /** Format: date-time */
            decidedAt: string | null;
            /** @description 결재 의견(상세 kind = detail에만, 영업 진행 모양·목록에는 없음) */
            comment?: string | null;
        };
        SeverityCountsDto: {
            high: number;
            medium: number;
            low: number;
        };
        FindingCountsDto: {
            open: components["schemas"]["SeverityCountsDto"];
            total: number;
        };
        ReviewLinkDto: {
            name: string;
            url: string;
        };
        AnswerDto: {
            itemNo: number;
            /** @enum {string|null} */
            answer: "met" | "unmet" | "na" | null;
            note: string;
            evidence: components["schemas"]["ReviewLinkDto"][];
        };
        RevBodyDto: {
            summary: string;
            technologyIds: string[];
            links: components["schemas"]["ReviewLinkDto"][];
            answers: components["schemas"]["AnswerDto"][];
            division: components["schemas"]["DivisionCode"];
        };
        CitationDto: {
            code: string;
            versionNo: number;
            itemNo?: number;
            /** @description 예: BSL-TA-0003@v2 #7 */
            label: string;
            title: string | null;
            latestVersionNo: number | null;
            /** @description 대체·폐기되어 더는 현재 버전이 아님 */
            retired: boolean;
        };
        ReviewTechnologyRefDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        ChecklistItemDto: {
            no: number;
            question: string;
            guide: string | null;
            required: boolean;
            evidenceRequired: boolean;
            grounds: components["schemas"]["CitationDto"][];
            /** @description 근거가 대체·폐기됨 */
            groundChanged?: boolean;
        };
        ChecklistVersionDto: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            gateId: string;
            versionNo: number;
            items: components["schemas"]["ChecklistItemDto"][];
            /** Format: date-time */
            createdAt: string;
        };
        StageDto: {
            order: number;
            name: string;
            area: components["schemas"]["ArchitectArea"] | null;
        };
        ApprovalLineVersionDto: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            gateId: string;
            versionNo: number;
            stages: components["schemas"]["StageDto"][];
            /** Format: date-time */
            createdAt: string;
        };
        AnswerSummaryDto: {
            met: number;
            unmet: number;
            na: number;
            unanswered: number;
        };
        ReviewVersionDto: {
            code: string;
            versionNo: number;
            status: components["schemas"]["VersionStatus"];
            title: string;
            body: components["schemas"]["RevBodyDto"];
            grounds: components["schemas"]["CitationDto"][];
            technologies: components["schemas"]["ReviewTechnologyRefDto"][];
            checklist: components["schemas"]["ChecklistVersionDto"];
            approvalLine: components["schemas"]["ApprovalLineVersionDto"];
            answerSummary: components["schemas"]["AnswerSummaryDto"];
            /** Format: date-time */
            needsReviewSince: string | null;
            /** @description 재검토 이유(인용 근거의 개정·대체·폐기) */
            needsReviewCauses: string[];
            etag: string;
            editable: boolean;
        };
        ReviewVersionRefDto: {
            versionNo: number;
            status: components["schemas"]["VersionStatus"];
            /** Format: date-time */
            approvedAt: string | null;
        };
        ReviewPermissionsDto: {
            edit: boolean;
            request: boolean;
            /** @description 결재 요청 철회·단계 결재자 재지정 (FR-020) */
            manageRequest: boolean;
            decide: boolean;
            addFinding: boolean;
            revise: boolean;
            discard: boolean;
            clearNeedsReview: boolean;
            /** @description 최신 버전에 댓글 쓰기 */
            comment: boolean;
            export: boolean;
        };
        ReviewDetailDto: {
            code: string;
            title: string;
            versionNo: number;
            system: components["schemas"]["ReviewSystemRefDto"];
            cycle: components["schemas"]["CycleDto"];
            gate: components["schemas"]["GateRefDto"];
            project: components["schemas"]["ProjectRefDto"] | null;
            /** @enum {string} */
            status: "draft" | "in_review" | "approved" | "rejected" | "waived" | "superseded" | "deprecated" | "discarded";
            currentStage: number | null;
            stageCount: number;
            stages: components["schemas"]["StageProgressDto"][];
            /** @enum {string|null} */
            result: "pass" | "conditional" | null;
            needsReview: boolean;
            findingCounts: components["schemas"]["FindingCountsDto"];
            /** Format: date-time */
            updatedAt: string;
            /** @enum {string} */
            kind: "detail" | "progress";
            owner?: components["schemas"]["UserRefDto"];
            version?: components["schemas"]["ReviewVersionDto"];
            versions?: components["schemas"]["ReviewVersionRefDto"][];
            permissions?: components["schemas"]["ReviewPermissionsDto"];
        };
        ReviewProgressDto: {
            code: string;
            title: string;
            versionNo: number;
            system: components["schemas"]["ReviewSystemRefDto"];
            cycle: components["schemas"]["CycleDto"];
            gate: components["schemas"]["GateRefDto"];
            project: components["schemas"]["ProjectRefDto"] | null;
            /** @enum {string} */
            status: "draft" | "in_review" | "approved" | "rejected" | "waived" | "superseded" | "deprecated" | "discarded";
            currentStage: number | null;
            stageCount: number;
            stages: components["schemas"]["StageProgressDto"][];
            /** @enum {string|null} */
            result: "pass" | "conditional" | null;
            needsReview: boolean;
            findingCounts: components["schemas"]["FindingCountsDto"];
            /** Format: date-time */
            updatedAt: string;
        };
        ReviewPageDto: {
            items: components["schemas"]["ReviewProgressDto"][];
            total: number;
            page: number;
            limit: number;
        };
        NewCycleDto: {
            name: string;
            /** @description 연-월(YYYY-MM) */
            startsOn?: string;
            /** @description 연-월(YYYY-MM) */
            endsOn?: string;
        };
        CreateReviewDto: {
            /** Format: uuid */
            systemId: string;
            /** Format: uuid */
            gateId: string;
            /**
             * Format: uuid
             * @description 없으면 newCycle 필수
             */
            cycleId?: string;
            newCycle?: components["schemas"]["NewCycleDto"];
            title?: string;
            /** @description 007 프로젝트 `{부문}/{코드}` */
            projectCode?: string;
        };
        CreatedReviewDto: {
            code: string;
        };
        ReviewGroundCandidateDto: {
            code: string;
            /** @enum {string} */
            type: "PRN" | "BSL" | "ADR";
            versionNo: number;
            title: string;
            /** @description 이 리뷰 시스템을 대상으로 한 ADR */
            forSystem: boolean;
        };
        GroundRefDto: {
            /** @description PRN-·BSL-·ADR- 코드 */
            code: string;
            versionNo: number;
            /** @description 기준선 항목 번호 */
            itemNo?: number;
        };
        SaveReviewDraftDto: {
            title: string;
            summary: string;
            technologyIds: string[];
            links: components["schemas"]["ReviewLinkDto"][];
            answers: components["schemas"]["AnswerDto"][];
            grounds: components["schemas"]["GroundRefDto"][];
        };
        ReadinessItemDto: {
            code: string;
            message: string;
            itemNos?: number[];
        };
        BaselineRefDto: {
            code: string;
            versionNo: number;
        };
        ReviewConflictDto: {
            /** Format: uuid */
            technologyId: string;
            citation: string;
            /** @enum {string} */
            level: "prohibited" | "sunset";
            versionLabel: string;
            baseline: components["schemas"]["BaselineRefDto"];
        };
        ReadinessDto: {
            problems: components["schemas"]["ReadinessItemDto"][];
            warnings: components["schemas"]["ReadinessItemDto"][];
            conflicts: components["schemas"]["ReviewConflictDto"][];
        };
        StageCandidatesDto: {
            order: number;
            name: string;
            area: components["schemas"]["ArchitectArea"] | null;
            candidates: components["schemas"]["UserRefDto"][];
        };
        StageAssignmentDto: {
            order: number;
            /** Format: uuid */
            userId: string;
        };
        RequestStagesDto: {
            stages: components["schemas"]["StageAssignmentDto"][];
        };
        ReplaceStageReviewerDto: {
            /** Format: uuid */
            userId: string;
        };
        ReviewDecideDto: {
            /** @enum {string} */
            decision: "approve" | "reject";
            /** @description reject면 10자 이상 필수 */
            comment?: string;
            /** @description 해결 안 된 댓글이 있어도 승인 */
            acknowledgeUnresolved?: boolean;
            /**
             * @description 마지막 단계 승인 시 필수
             * @enum {string}
             */
            result?: "pass" | "conditional";
        };
        ReasonDto: {
            reason: string;
        };
        ReviewCompletionDto: {
            comment: string;
            versionNo: number;
        };
        TextChangeDto: {
            before: string;
            after: string;
        };
        AnswerChangeDto: {
            itemNo: number;
            before: components["schemas"]["AnswerDto"] | null;
            after: components["schemas"]["AnswerDto"] | null;
        };
        ListChangeDto: {
            added: string[];
            removed: string[];
        };
        ReviewCompareDto: {
            from: number;
            to: number;
            title: components["schemas"]["TextChangeDto"];
            summary: components["schemas"]["TextChangeDto"];
            answers: components["schemas"]["AnswerChangeDto"][];
            grounds: components["schemas"]["ListChangeDto"];
            technologies: components["schemas"]["ListChangeDto"];
        };
        ReviewExportDto: {
            versionNo: number;
        };
        ReviewExportResultDto: {
            /** Format: uuid */
            exportId: string;
            /** Format: date-time */
            exportedAt: string;
            exporter: components["schemas"]["UserRefDto"];
        };
        FindingEventDto: {
            kind: string;
            actor: components["schemas"]["UserRefDto"];
            note: string | null;
            evidence: components["schemas"]["ReviewLinkDto"][];
            /** Format: date-time */
            at: string;
        };
        FindingDto: {
            no: number;
            title: string;
            body: string;
            /** @enum {string} */
            severity: "high" | "medium" | "low";
            /** @enum {string} */
            status: "open" | "resolved" | "closed" | "accepted";
            grounds: components["schemas"]["CitationDto"][];
            checklistItemNos: number[];
            assignee: components["schemas"]["UserRefDto"];
            /** Format: date */
            dueOn: string | null;
            overdue: boolean;
            createdBy: components["schemas"]["UserRefDto"];
            /** Format: date-time */
            createdAt: string;
            events: components["schemas"]["FindingEventDto"][];
            /**
             * @description 전이 응답: 자동 통과 반영
             * @enum {string|null}
             */
            reviewResult?: "pass" | "conditional" | null;
        };
        FindingInputDto: {
            title: string;
            body?: string;
            /** @enum {string} */
            severity: "high" | "medium" | "low";
            grounds?: components["schemas"]["GroundRefDto"][];
            checklistItemNos?: number[];
            /** Format: uuid */
            assigneeId: string;
            /** Format: date */
            dueOn?: string | null;
        };
        UpdateFindingDto: {
            title?: string;
            body?: string;
            /** @enum {string} */
            severity?: "high" | "medium" | "low";
            grounds?: components["schemas"]["GroundRefDto"][];
            checklistItemNos?: number[];
            /** Format: uuid */
            assigneeId?: string;
            /** Format: date */
            dueOn?: string | null;
        };
        FindingTransitionDto: {
            /** @enum {string} */
            action: "resolve" | "close" | "reopen" | "accept";
            /** @description 조치함 10자 이상, 다시 열기·수용 사유 필수 */
            note?: string;
            evidence?: components["schemas"]["ReviewLinkDto"][];
        };
        UpdateCycleDto: {
            name?: string;
            /** @description 연-월(YYYY-MM) */
            startsOn?: string | null;
            /** @description 연-월(YYYY-MM) */
            endsOn?: string | null;
            /** @enum {string} */
            status?: "open" | "closed";
        };
        GateStatusDto: {
            gate: components["schemas"]["GateRefDto"];
            /** @enum {string} */
            state: "not_requested" | "draft" | "waiting_previous" | "in_review" | "rejected" | "conditional" | "pass" | "discarded";
            review: components["schemas"]["ReviewProgressDto"] | null;
        };
        GateDto: {
            /** Format: uuid */
            id: string;
            name: string;
            description: string | null;
            sortOrder: number;
            skippable: boolean;
            active: boolean;
            checklistVersionNo: number | null;
            approvalLineVersionNo: number | null;
        };
        CreateGateDto: {
            name: string;
            description?: string | null;
            skippable?: boolean;
        };
        ReorderGatesDto: {
            gateIds: string[];
        };
        UpdateGateDto: {
            name?: string;
            description?: string | null;
            skippable?: boolean;
            /** @description false면 사용 중지(삭제는 없음) */
            active?: boolean;
        };
        ChecklistItemInputDto: {
            /** @description 기존 항목이면 번호 유지, 새 항목은 생략 */
            no?: number;
            question: string;
            guide?: string | null;
            required: boolean;
            evidenceRequired: boolean;
            grounds?: components["schemas"]["GroundRefDto"][];
        };
        PublishChecklistDto: {
            items: components["schemas"]["ChecklistItemInputDto"][];
        };
        StageInputDto: {
            name: string;
            /** @description null이면 영역 무관 */
            area: components["schemas"]["ArchitectArea"] | null;
        };
        PublishApprovalLineDto: {
            stages: components["schemas"]["StageInputDto"][];
        };
        PrincipleScopeViewDto: {
            /** @enum {string} */
            kind: "common" | "divisions";
            codes?: string[];
        };
        PrincipleExceptionsDto: {
            /** @description 예외가 허용되는 조건 */
            conditions: string;
            /** @description 승인 절차(예: ADR로 승인) */
            process: string;
        };
        PrincipleImpactsDto: {
            organization: string;
            technology: string;
            cost: string;
        };
        ResponseItemDto: {
            title: string;
            detail: string;
        };
        ResponseRiskDto: {
            risk: string;
            mitigation: string;
        };
        RequirementResponseDto: {
            /** @description 목표 한 줄 */
            goal: string;
            strategies: components["schemas"]["ResponseItemDto"][];
            tasks: components["schemas"]["ResponseItemDto"][];
            risks: components["schemas"]["ResponseRiskDto"][];
        };
        PrincipleActionableDto: {
            /** @description 원칙 한두 문장 */
            statement: string;
            /** @description 해결하는 문제 */
            problem: string;
            /** @description 항목마다 300자 이하 */
            benefits: string[];
            /** @description 항목마다 300자 이하 */
            dos: string[];
            /** @description 항목마다 300자 이하 */
            donts: string[];
            /** @description 항목마다 300자 이하 */
            checks: string[];
            exceptions: components["schemas"]["PrincipleExceptionsDto"];
            impacts: components["schemas"]["PrincipleImpactsDto"];
            /** @description 대응 전략(061). 요구사항 원칙이 아니면 빈 것 */
            response: components["schemas"]["RequirementResponseDto"];
        };
        CatalogEntryDto: {
            code: string;
            citation: string;
            name: string;
            scope: components["schemas"]["PrincipleScopeViewDto"];
            /** @enum {string} */
            bodySchema: "principle@1" | "principle@2";
            statement: string;
            rationale: string;
            implications: string;
            actionable: components["schemas"]["PrincipleActionableDto"] | null;
            /** Format: date-time */
            approvedAt: string;
            needsReview: boolean;
            /** @description 067 프로젝트 */
            project: components["schemas"]["ProjectRefDto"] | null;
        };
        CatalogAreaDto: {
            area: components["schemas"]["ArchitectArea"];
            principles: components["schemas"]["CatalogEntryDto"][];
        };
        CatalogMoveDto: {
            /** @example PRN-TA-0003 */
            code: string;
            /** @description null이면 영역 맨 앞 */
            after: string | null;
        };
        ExportRequestDto: {
            /** @description 원칙 하나만 반출. 없으면 카탈로그 */
            code?: string;
            /** @enum {string} */
            division?: "FIN" | "AIR" | "LOG" | "MOB";
            /** @description 067 프로젝트 `{부문}/{코드}` 또는 none */
            project?: string;
        };
        ExportResultDto: {
            exportId: string;
            /** Format: date-time */
            exportedAt: string;
            exporter: components["schemas"]["UserRefDto"];
            entries: components["schemas"]["CatalogEntryDto"][];
        };
        PrincipleSummaryDto: {
            code: string;
            area: components["schemas"]["ArchitectArea"];
            name: string;
            status: components["schemas"]["VersionStatus"];
            versionNo: number;
            hasOpenDraft: boolean;
            scope: components["schemas"]["PrincipleScopeViewDto"];
            needsReview: boolean;
            terms: components["schemas"]["TaxonomyTermDto"][];
            tags: components["schemas"]["TagDto"][];
            /** @description 067 프로젝트 */
            project: components["schemas"]["ProjectRefDto"] | null;
            /** Format: date-time */
            updatedAt: string;
        };
        PrinciplePageDto: {
            items: components["schemas"]["PrincipleSummaryDto"][];
            total: number;
            page: number;
            limit: number;
        };
        PrinciplePermissionsDto: {
            edit: boolean;
            requestReview: boolean;
            /** @description 검토자 추가·빼기·철회 */
            manageReview: boolean;
            decide: boolean;
            revise: boolean;
            deprecate: boolean;
            comment: boolean;
            /** @description 태그·기술 카테고리 변경 */
            metadata: boolean;
            export: boolean;
        };
        PrincipleVersionDto: {
            /** @example PRN-TA-0003 */
            code: string;
            area: components["schemas"]["ArchitectArea"];
            versionNo: number;
            /** @example PRN-TA-0003@v2 */
            citation: string;
            name: string;
            /**
             * @description 본문 판(010). @1은 이전 형식
             * @enum {string}
             */
            bodySchema: "principle@1" | "principle@2";
            /** @description @1 서술 또는 @2 원칙 문장 */
            statement: string;
            /** @description @1만(@2는 빈 글) */
            rationale: string;
            /** @description @1만(@2는 빈 글) */
            implications: string;
            /** @description @2 실행형 본문 */
            actionable: components["schemas"]["PrincipleActionableDto"] | null;
            scope: components["schemas"]["PrincipleScopeViewDto"];
            status: components["schemas"]["VersionStatus"];
            needsReview: boolean;
            latestApprovedVersionNo: number | null;
            author: components["schemas"]["UserRefDto"];
            editors: components["schemas"]["UserRefDto"][];
            /** Format: date-time */
            approvedAt: string | null;
            /** Format: date-time */
            createdAt: string;
            related: components["schemas"]["LinkDto"][];
            reviewRequest: components["schemas"]["ReviewRequestDto"] | null;
            unresolvedComments: number;
            etag: string;
            permissions: components["schemas"]["PrinciplePermissionsDto"];
        };
        PrincipleHistoryDto: {
            versionNo: number;
            status: components["schemas"]["VersionStatus"];
            author: components["schemas"]["UserRefDto"];
            approvedBy: components["schemas"]["UserRefDto"][];
            /** Format: date-time */
            approvedAt: string | null;
            rejectionReasons: string[];
            /** Format: date-time */
            createdAt: string;
        };
        PrincipleDetailDto: {
            code: string;
            area: components["schemas"]["ArchitectArea"];
            owner: components["schemas"]["UserRefDto"];
            /** @enum {string} */
            lifecycle: "active" | "deprecated";
            replacedBy: string | null;
            current: components["schemas"]["PrincipleVersionDto"];
            openDraftVersionNo: number | null;
            versions: components["schemas"]["PrincipleHistoryDto"][];
            referencedBy: components["schemas"]["LinkDto"][];
            terms: components["schemas"]["TaxonomyTermDto"][];
            tags: components["schemas"]["TagDto"][];
            catalogRank: number | null;
            /** @description 067 프로젝트 */
            project: components["schemas"]["ProjectRefDto"] | null;
            /** @description 메타데이터 락(PATCH /artifacts/{code}/metadata) */
            etag: string;
        };
        PrincipleScopeDto: {
            /** @enum {string} */
            kind: "common" | "divisions" | "clients";
            /** @description kind=divisions일 때 1개 이상 */
            codes?: ("FIN" | "AIR" | "LOG" | "MOB")[];
            /** @description kind=clients일 때 고객사 1개 이상(053) */
            ids?: string[];
        };
        CopyPrincipleDto: {
            scope: components["schemas"]["PrincipleScopeDto"];
        };
        CreatedPrincipleDto: {
            /** @example PRN-TA-0003 */
            code: string;
        };
        CreatePrincipleDto: {
            problem?: string;
            /** @description 항목마다 300자 이하 */
            benefits?: string[];
            /** @description 항목마다 300자 이하 */
            dos?: string[];
            /** @description 항목마다 300자 이하 */
            donts?: string[];
            /** @description 항목마다 300자 이하 */
            checks?: string[];
            exceptions?: components["schemas"]["PrincipleExceptionsDto"];
            impacts?: components["schemas"]["PrincipleImpactsDto"];
            /** @description 대응 전략(061). 요구사항 원칙이 아니면 저장하지 않는다 */
            response?: components["schemas"]["RequirementResponseDto"];
            /** @description 마크다운 */
            statement?: string;
            rationale?: string;
            implications?: string;
            /**
             * @example [
             *       "PRN-AA-0001@v1"
             *     ]
             */
            relatedCitations?: string[];
            area: components["schemas"]["ArchitectArea"];
            name: string;
            scope: components["schemas"]["PrincipleScopeDto"];
            /** @description 067 프로젝트 `{부문}/{코드}`. 범위에 든 고객사의 프로젝트만 */
            projectCode?: string;
            termIds?: string[];
            tags?: string[];
        };
        EditPrincipleDraftDto: {
            problem?: string;
            /** @description 항목마다 300자 이하 */
            benefits?: string[];
            /** @description 항목마다 300자 이하 */
            dos?: string[];
            /** @description 항목마다 300자 이하 */
            donts?: string[];
            /** @description 항목마다 300자 이하 */
            checks?: string[];
            exceptions?: components["schemas"]["PrincipleExceptionsDto"];
            impacts?: components["schemas"]["PrincipleImpactsDto"];
            /** @description 대응 전략(061). 요구사항 원칙이 아니면 저장하지 않는다 */
            response?: components["schemas"]["RequirementResponseDto"];
            /** @description 마크다운 */
            statement?: string;
            rationale?: string;
            implications?: string;
            /**
             * @example [
             *       "PRN-AA-0001@v1"
             *     ]
             */
            relatedCitations?: string[];
            name?: string;
            scope?: components["schemas"]["PrincipleScopeDto"];
        };
        DeprecationRequestDto: {
            reason: string;
            /**
             * @description 대체 원칙(승인된 PRN)
             * @example PRN-TA-0004
             */
            replacementCode?: string;
            /** @description 승인본이 있으면 필수 */
            reviewerIds?: string[];
        };
        /** @enum {string} */
        ProjectPhase: "planning" | "analysis" | "design" | "build" | "test" | "transition" | "operation";
        /** @enum {string} */
        ProjectHealthLevel: "risk" | "watch" | "ok";
        /** @enum {string} */
        ProjectSort: "health" | "activity" | "name" | "ends";
        ProjectMemberDto: {
            /** Format: uuid */
            id: string;
            name: string;
            active: boolean;
        };
        ProjectGatePlanDto: {
            /** Format: uuid */
            gateId: string;
            gateName: string;
            /** Format: date */
            dueOn: string;
        };
        ProjectSystemDto: {
            /** Format: uuid */
            id: string;
            name: string;
            division: components["schemas"]["DivisionCode"];
        };
        /** @enum {string} */
        ProjectSignalKey: "gate_overdue" | "prohibited_tech" | "sunset_passed" | "action_overdue" | "noncompliant_assessment" | "gate_due_soon" | "sunset_soon" | "adr_needs_review" | "finding_overdue" | "exception_expiring" | "noncompliant_items" | "period_overrun";
        /** @enum {string} */
        ProjectSignalLevel: "risk" | "watch";
        HealthSignalDto: {
            key: components["schemas"]["ProjectSignalKey"];
            level: components["schemas"]["ProjectSignalLevel"];
            count: number;
            /** @description 근거 항목(게이트·ADR 코드·기술·평가 코드 등) */
            refs: string[];
        };
        ProjectHealthDto: {
            level: components["schemas"]["ProjectHealthLevel"];
            signals: components["schemas"]["HealthSignalDto"][];
        };
        /** @enum {string} */
        ProjectGateState: "passed" | "in_review" | "draft" | "rejected" | "upcoming";
        NextGateDto: {
            /** Format: uuid */
            id: string;
            name: string;
            state: components["schemas"]["ProjectGateState"];
            /** Format: date */
            dueOn: string | null;
            overdue: boolean;
        };
        ProjectCountsDto: {
            adrs: number;
            reviews: number;
            assessments: number;
            /** @description 본인 AI 권고 요청(감사 권한은 전부) */
            aiRequests: number;
        };
        PeriodProgressDto: {
            /** @description 지난 비율 0~100 */
            elapsedPct: number | null;
            /** @description 종료까지 남은 일수(음수 = 지남) */
            daysLeft: number | null;
            overrun: boolean;
        };
        ProjectSummaryDto: {
            health: components["schemas"]["ProjectHealthDto"];
            nextGate: components["schemas"]["NextGateDto"] | null;
            gatesPassed: number;
            gatesTotal: number;
            counts: components["schemas"]["ProjectCountsDto"];
            period: components["schemas"]["PeriodProgressDto"];
            /** Format: date-time */
            lastActivityAt: string | null;
        };
        ProjectListItemDto: {
            /** Format: uuid */
            id: string;
            /** @example NGB */
            code: string;
            /** @example 차세대 정산 */
            name: string;
            division: components["schemas"]["DivisionCode"];
            status: components["schemas"]["ProjectStatus"];
            divisionName: string;
            /** @description 053 고객사. 사내 프로젝트는 null */
            client: components["schemas"]["ClientRefDto"] | null;
            description: string | null;
            /** Format: date */
            startsOn: string | null;
            /** Format: date */
            endsOn: string | null;
            /** @description 012 단계 */
            phase: components["schemas"]["ProjectPhase"];
            leadArchitect: components["schemas"]["ProjectMemberDto"] | null;
            pm: components["schemas"]["ProjectMemberDto"] | null;
            /** @description 게이트별 계획 기한(게이트 순서) */
            gatePlan: components["schemas"]["ProjectGatePlanDto"][];
            systems: components["schemas"]["ProjectSystemDto"][];
            /** @description 수정 시 If-Match */
            etag: string;
            summary: components["schemas"]["ProjectSummaryDto"];
        };
        PhaseFacetDto: {
            planning: number;
            analysis: number;
            design: number;
            build: number;
            test: number;
            transition: number;
            operation: number;
        };
        HealthFacetDto: {
            risk: number;
            watch: number;
            ok: number;
        };
        ProjectFacetsDto: {
            /** @description 단계별 수(건강 조건만 적용) */
            phase: components["schemas"]["PhaseFacetDto"];
            /** @description 건강별 수(단계 조건만 적용) */
            health: components["schemas"]["HealthFacetDto"];
        };
        ProjectPageDto: {
            items: components["schemas"]["ProjectListItemDto"][];
            total: number;
            page: number;
            limit: number;
            facets: components["schemas"]["ProjectFacetsDto"];
        };
        ProjectGatePlanInputDto: {
            /** Format: uuid */
            gateId: string;
            /** Format: date */
            dueOn: string;
        };
        CreateProjectDto: {
            /**
             * Format: uuid
             * @description 053 고객사(프로젝트 부문의 고객사). null이면 사내 프로젝트
             */
            clientId?: string | null;
            phase?: components["schemas"]["ProjectPhase"];
            /**
             * Format: uuid
             * @description 리드 아키텍트
             */
            leadArchitectId?: string | null;
            /**
             * Format: uuid
             * @description PM
             */
            pmId?: string | null;
            /** @description 게이트별 계획 기한. 주면 통째로 바꾼다 */
            gatePlan?: components["schemas"]["ProjectGatePlanInputDto"][];
            description?: string | null;
            /** Format: date */
            startsOn?: string | null;
            /** Format: date */
            endsOn?: string | null;
            status?: components["schemas"]["ProjectStatus"];
            systemIds?: string[];
            divisionCode: components["schemas"]["DivisionCode"];
            code: string;
            name: string;
        };
        ProjectDto: {
            /** Format: uuid */
            id: string;
            /** @example NGB */
            code: string;
            /** @example 차세대 정산 */
            name: string;
            division: components["schemas"]["DivisionCode"];
            status: components["schemas"]["ProjectStatus"];
            divisionName: string;
            /** @description 053 고객사. 사내 프로젝트는 null */
            client: components["schemas"]["ClientRefDto"] | null;
            description: string | null;
            /** Format: date */
            startsOn: string | null;
            /** Format: date */
            endsOn: string | null;
            /** @description 012 단계 */
            phase: components["schemas"]["ProjectPhase"];
            leadArchitect: components["schemas"]["ProjectMemberDto"] | null;
            pm: components["schemas"]["ProjectMemberDto"] | null;
            /** @description 게이트별 계획 기한(게이트 순서) */
            gatePlan: components["schemas"]["ProjectGatePlanDto"][];
            systems: components["schemas"]["ProjectSystemDto"][];
            /** @description 수정 시 If-Match */
            etag: string;
        };
        NextProjectCodeDto: {
            /**
             * @description 부문-연도-일련번호. 비어 있는 다음 번호
             * @example FIN-2026-004
             */
            code: string;
        };
        MemberCandidateDto: {
            /** Format: uuid */
            id: string;
            name: string;
            team: string;
            jobTitle: string | null;
            /** @description 역할(영역): architect:TA 등 */
            roles: string[];
        };
        SystemRefLiteDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        GateReviewRefDto: {
            code: string;
            title: string;
            system: components["schemas"]["SystemRefLiteDto"];
            status: string;
            /** @enum {string|null} */
            result: "pass" | "conditional" | null;
            /** @description 영업 진행 모양(지적 내용 없음) */
            progressOnly: boolean;
            openFindings: number;
        };
        GateProgressDto: {
            /** Format: uuid */
            id: string;
            name: string;
            state: components["schemas"]["ProjectGateState"];
            /** Format: date */
            dueOn: string | null;
            overdue: boolean;
            daysLeft: number | null;
            reviews: components["schemas"]["GateReviewRefDto"][];
        };
        DecisionCountsDto: {
            draft: number;
            in_review: number;
            approved: number;
            rejected: number;
            superseded: number;
            deprecated: number;
        };
        DecisionItemDto: {
            code: string;
            title: string;
            area: string | null;
            status: string;
            needsReview: boolean;
            /** Format: date-time */
            approvedAt: string | null;
            /** Format: date-time */
            updatedAt: string;
        };
        ProjectDecisionsDto: {
            total: number;
            counts: components["schemas"]["DecisionCountsDto"];
            /** @description 재검토 필요 현행 ADR 수 */
            needsReview: number;
            /** @description 최근 바뀐 순(최대 50) */
            items: components["schemas"]["DecisionItemDto"][];
        };
        TechConformanceDto: {
            /** Format: uuid */
            id: string;
            name: string;
            /**
             * @description null = 기준 없음
             * @enum {string|null}
             */
            level: "standard" | "allowed" | "assess" | "sunset" | "prohibited" | null;
            /** @description 기준선 항목 인용 */
            citation: string | null;
            /** Format: date */
            sunsetOn: string | null;
            /** @description 퇴출일까지 남은 일수(음수 = 지남) */
            sunsetDays: number | null;
            /** @description 이 기술을 고른 ADR */
            adrs: string[];
        };
        FindingTallyDto: {
            open: number;
            overdue: number;
        };
        AssessmentRefDto: {
            code: string;
            title: string;
            system: components["schemas"]["SystemRefLiteDto"];
            status: string;
            /** @enum {string|null} */
            grade: "compliant" | "partial" | "noncompliant" | null;
            rate: number | null;
            noncompliantItems: number;
            openActions: number;
            progressOnly: boolean;
            /** Format: date-time */
            updatedAt: string;
        };
        GradeMixDto: {
            compliant: number;
            partial: number;
            noncompliant: number;
            /** @description 승인된 결과 없음 */
            pending: number;
        };
        ActionDueDto: {
            assessmentCode: string;
            no: number;
            /** @description 영업 진행 모양은 null */
            title: string | null;
            status: string;
            /** Format: date */
            dueOn: string;
            daysLeft: number;
            overdue: boolean;
        };
        ExceptionDueDto: {
            assessmentCode: string;
            itemKey: string;
            /** @enum {string} */
            kind: "adr" | "own";
            adrCode: string | null;
            /** Format: date */
            expiresOn: string | null;
            expired: boolean;
            daysLeft: number | null;
        };
        ProjectComplianceDto: {
            assessments: components["schemas"]["AssessmentRefDto"][];
            grades: components["schemas"]["GradeMixDto"];
            /** @description 열린 시정 조치(기한 순) */
            actions: components["schemas"]["ActionDueDto"][];
            /** @description 승인된 예외(만료 순) */
            exceptions: components["schemas"]["ExceptionDueDto"][];
        };
        AiFollowUpCountsDto: {
            open: number;
            drafting: number;
            in_review: number;
            decided: number;
        };
        AiRequestRefDto: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "advice" | "draft_check";
            status: string;
            summary: string;
            /** Format: date-time */
            createdAt: string;
            /** @description 050 권고 이후 추적: 기술 판정·제안 방향·정해야 할 것의 결정 상태별 수(완료된 권고만) */
            followUp: components["schemas"]["AiFollowUpCountsDto"] | null;
        };
        ProjectAiDto: {
            total: number;
            items: components["schemas"]["AiRequestRefDto"][];
        };
        /** @enum {string} */
        ProjectActivityKind: "adr_created" | "adr_approved" | "review_created" | "review_result" | "assessment_approved" | "action_created" | "ai_request";
        ActivityDto: {
            /** Format: date-time */
            at: string;
            kind: components["schemas"]["ProjectActivityKind"];
            code: string | null;
            title: string;
            href: string | null;
        };
        ProjectOverviewDto: {
            project: components["schemas"]["ProjectDto"];
            /**
             * Format: date
             * @description KST 오늘
             */
            today: string;
            period: components["schemas"]["PeriodProgressDto"];
            health: components["schemas"]["ProjectHealthDto"];
            nextGate: components["schemas"]["NextGateDto"] | null;
            gates: components["schemas"]["GateProgressDto"][];
            decisions: components["schemas"]["ProjectDecisionsDto"];
            /** @description 금지·퇴출 예정 먼저 */
            technologies: components["schemas"]["TechConformanceDto"][];
            /** @description 리뷰 지적사항 */
            findings: components["schemas"]["FindingTallyDto"];
            compliance: components["schemas"]["ProjectComplianceDto"];
            ai: components["schemas"]["ProjectAiDto"];
            activity: components["schemas"]["ActivityDto"][];
        };
        UpdateProjectDto: {
            /**
             * Format: uuid
             * @description 053 고객사(프로젝트 부문의 고객사). null이면 사내 프로젝트
             */
            clientId?: string | null;
            phase?: components["schemas"]["ProjectPhase"];
            /**
             * Format: uuid
             * @description 리드 아키텍트
             */
            leadArchitectId?: string | null;
            /**
             * Format: uuid
             * @description PM
             */
            pmId?: string | null;
            /** @description 게이트별 계획 기한. 주면 통째로 바꾼다 */
            gatePlan?: components["schemas"]["ProjectGatePlanInputDto"][];
            description?: string | null;
            /** Format: date */
            startsOn?: string | null;
            /** Format: date */
            endsOn?: string | null;
            status?: components["schemas"]["ProjectStatus"];
            systemIds?: string[];
            code?: string;
            name?: string;
        };
        /** @enum {string} */
        ProjectDocumentKind: "rfp" | "proposal" | "contract" | "minutes" | "deliverable" | "other";
        /** @enum {string} */
        ProjectDocumentMediaType: "pdf" | "docx" | "pptx" | "xlsx" | "hwp" | "hwpx";
        ProjectDocumentUploaderDto: {
            /** Format: uuid */
            id: string;
            name: string;
        };
        ProjectDocumentRevisionDto: {
            /** Format: uuid */
            id: string;
            revision: number;
            fileName: string;
            mediaType: components["schemas"]["ProjectDocumentMediaType"];
            sizeBytes: number;
            note: string | null;
            uploadedBy: components["schemas"]["ProjectDocumentUploaderDto"] | null;
            /** Format: date-time */
            uploadedAt: string;
        };
        ProjectDocumentSeriesDto: {
            /** Format: uuid */
            seriesId: string;
            kind: components["schemas"]["ProjectDocumentKind"];
            title: string;
            latest: components["schemas"]["ProjectDocumentRevisionDto"];
            /** @description 지난 판(새것부터) */
            previous: components["schemas"]["ProjectDocumentRevisionDto"][];
        };
        ProjectDocumentListDto: {
            /** @description 올리기·새 판·보관을 할 수 있는가 */
            canManage: boolean;
            series: components["schemas"]["ProjectDocumentSeriesDto"][];
        };
        IssueProjectDocumentDto: {
            /** @description 새 판이면 무시(그 문서 것) */
            kind: components["schemas"]["ProjectDocumentKind"];
            /** @description 새 판이면 무시(그 문서 것) */
            title: string;
            note?: string | null;
            fileName: string;
            mediaType: components["schemas"]["ProjectDocumentMediaType"];
            sizeBytes: number;
            /**
             * Format: uuid
             * @description 주면 그 문서의 새 판
             */
            seriesId?: string;
        };
        IssuedProjectDocumentDto: {
            /** Format: uuid */
            id: string;
            /** @description 브라우저가 PUT으로 직접 올린다 */
            uploadUrl: string;
            /** Format: date-time */
            expiresAt: string;
        };
        HealthDto: {
            /** @enum {string} */
            status: "ok" | "error";
            /** @enum {string} */
            database: "up" | "down";
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    Audit_list: {
        parameters: {
            query?: {
                from?: string;
                to?: string;
                actorId?: string;
                /** @description 행위자 이름·이메일 부분 일치 */
                actor?: string;
                targetType?: string;
                targetId?: string;
                /** @description 예: role. 또는 auth.login */
                actionPrefix?: string;
                cursor?: string;
                /** @description 번호 페이지(커서와 함께 쓰지 않음) */
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 관리자·감사자. 수정·삭제 API는 없다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuditPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Inbox_workItems: {
        parameters: {
            query?: {
                cursor?: string;
                limit?: number;
                done?: boolean;
                /** @description 원천 산출물의 사업부문 */
                divisionCode?: components["schemas"]["DivisionCode"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WorkItemPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Inbox_notifications: {
        parameters: {
            query?: {
                cursor?: string;
                limit?: number;
                unread?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 자동 갱신은 x-passive: 1 헤더를 붙여 세션 활동으로 치지 않는다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Inbox_read: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MarkReadDto"];
            };
        };
        responses: {
            /** @description 처리됨 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Me_me: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MeDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Me_preferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PreferencesDto"];
            };
        };
        responses: {
            /** @description 저장됨 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Divisions_org: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 가입 화면의 담당·팀 목록 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrgUnitDto"][];
                };
            };
        };
    };
    Divisions_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DivisionDto"][];
                };
            };
        };
    };
    Users_list: {
        parameters: {
            query?: {
                /** @description 이름·이메일 부분 일치 */
                q?: string;
                /** @description 활성 역할이 없는 사용자만 */
                unassigned?: boolean;
                status?: components["schemas"]["UserStatus"];
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Users_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Users_status: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UserStatusDto"];
            };
        };
        responses: {
            /** @description 변경됨. 비활성 시 세션 즉시 폐기 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Users_grant: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RoleGrantDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoleAssignmentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Users_revoke: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: string;
                assignmentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 회수됨. 행은 남고 revokedAt이 기록된다 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Auth_signupEmailCode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmailRequestDto"];
            };
        };
        responses: {
            /** @description 이메일 코드 발송됨. tig_challenge 쿠키 발급 */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CodeSentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Auth_signupSmsCode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SignupSmsCodeRequestDto"];
            };
        };
        responses: {
            /** @description 문자 코드 발송됨. tig_challenge 쿠키 발급 */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CodeSentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Auth_signupCheck: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SignupCheckDto"];
            };
        };
        responses: {
            /** @description 코드가 맞음. 사용 처리는 가입 완료 때 한다 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Auth_signupVerify: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SignupVerifyDto"];
            };
        };
        responses: {
            /** @description 가입 완료. 세션 쿠키 발급 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MeDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Auth_loginCode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmailRequestDto"];
            };
        };
        responses: {
            /** @description 코드 발송됨. tig_challenge 쿠키 발급 */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CodeSentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Auth_loginVerify: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VerifyRequestDto"];
            };
        };
        responses: {
            /** @description 로그인 성공. 세션 쿠키 발급 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MeDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Auth_logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 로그아웃됨 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    EmergencyCodes_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EmailRequestDto"];
            };
        };
        responses: {
            /** @description 발급됨. 코드는 이 응답에서만 볼 수 있다 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EmergencyCodeDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Artifacts_list: {
        parameters: {
            query?: {
                type?: components["schemas"]["ArtifactType"];
                architectArea?: components["schemas"]["ArchitectArea"];
                /** @description ID 접두·제목·본문 검색 */
                q?: string;
                divisionCode?: components["schemas"]["DivisionCode"];
                status?: components["schemas"]["VersionStatus"];
                needsReview?: boolean;
                /** @description 모두 가진 산출물만 */
                termId?: string[];
                /** @description 모두 가진 산출물만 */
                tag?: string[];
                /** @description 프로젝트 `{부문}/{코드}` 또는 none(프로젝트 없음) — 007 */
                project?: string;
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArtifactPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Artifacts_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArtifactDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Artifacts_version: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArtifactVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Artifacts_source: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 복사본의 원본과 변경 여부(053) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArtifactSourceResponseDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Artifacts_sourceAck: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 원본 변경 확인함(053) — 복사본 담당자·관리자 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArtifactSourceResponseDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Artifacts_links: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 권한 없는 상대는 인용만 보이고 title은 null */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LinksDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Artifacts_metadata: {
        parameters: {
            query?: never;
            header: {
                /** @description 산출물 ETag */
                "If-Match": string;
            };
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateMetadataDto"];
            };
        };
        responses: {
            /** @description 태그·분류 변경. 버전은 그대로이고 감사에 전·후가 남는다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArtifactDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Artifacts_deprecate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeprecateDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArtifactDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Comments_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CommentDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Comments_add: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddCommentDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CommentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Comments_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                commentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 지움(본인 댓글, 답글 없음) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Comments_resolve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                commentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 해결됨 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Comments_reopen: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                commentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 다시 열림 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Taxonomy_terms: {
        parameters: {
            query: {
                scheme: components["schemas"]["TaxonomyScheme"];
                includeInactive?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TaxonomyTermDetailDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Taxonomy_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateTermDto"];
            };
        };
        responses: {
            /** @description 기술 카테고리 추가 (관리자) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TaxonomyTermDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Taxonomy_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                termId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 쓰인 적 없는 기술 카테고리만 삭제 (관리자). 쓰인 값은 409(term-in-use) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Taxonomy_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                termId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateTermDto"];
            };
        };
        responses: {
            /** @description 이름 변경·사용 중지 (관리자). 삭제는 없다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TaxonomyTermDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Taxonomy_suggest: {
        parameters: {
            query: {
                q: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 최대 10개. 접두 일치를 먼저, 그다음 유사도 순 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TagDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Technology_search: {
        parameters: {
            query?: {
                q?: string;
                /** @description 사용 중지·병합된 기술 포함(관리 화면) */
                includeInactive?: boolean;
                /** @description 기술 분류로 좁히기 — 대분류면 그 아래 소분류 전부(051 기술 고르기 목록) */
                categoryId?: string;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 기술 검색 — 이름·별칭 (FR-003a) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TechnologyPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Technology_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateTechnologyDto"];
            };
        };
        responses: {
            /** @description 기술 등록 — 아키텍트·관리자. 겹치면 409(technology-exists, existing) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TechnologyDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Technology_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 기술 하나와 관계 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TechnologyDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Technology_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateTechnologyDto"];
            };
        };
        responses: {
            /** @description 이름·별칭·기본 카테고리·사용 여부 (관리자) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TechnologyDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Technology_merge: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MergeTechnologyDto"];
            };
        };
        responses: {
            /** @description 이 기술을 다른 기술로 병합 (관리자). 남는 기술을 돌려준다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TechnologyDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Technology_addRelation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateRelationDto"];
            };
        };
        responses: {
            /** @description 관계 추가 — 아키텍트·관리자. 자기·중복·순환은 409(technology-relation-invalid) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TechnologyDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Technology_removeRelation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                relationId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 관계 삭제 — 아키텍트·관리자 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    System_search: {
        parameters: {
            query?: {
                q?: string;
                /** @description 053 이 고객사의 시스템만 */
                clientId?: string;
                includeInactive?: boolean;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 시스템 검색 — 이름·별칭 (004 FR-005) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SystemPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    System_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateSystemDto"];
            };
        };
        responses: {
            /** @description 시스템 등록 — ADR을 만들 수 있는 사용자(소속 부문은 권한 범위). 겹치면 409(system-exists, existing) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SystemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    System_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateSystemDto"];
            };
        };
        responses: {
            /** @description 이름·별칭·소속 부문·사용 여부 (관리자) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SystemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    System_merge: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MergeSystemDto"];
            };
        };
        responses: {
            /** @description 이 시스템을 다른 시스템으로 병합 (관리자). 남는 시스템을 돌려준다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SystemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Client_list: {
        parameters: {
            query?: {
                division?: components["schemas"]["DivisionCode"];
                includeInactive?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 볼 수 있는 부문의 고객사 (053) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Client_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateClientDto"];
            };
        };
        responses: {
            /** @description 고객사 만들기 — 관리자, 그 부문 아키텍트. 부문 안에서 이름이 겹치면 409 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Client_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateClientDto"];
            };
        };
        responses: {
            /** @description 이름·별칭·사용 여부 — 관리자, 그 부문 아키텍트 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Search_find: {
        parameters: {
            query: {
                q: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 볼 수 있는 산출물만, 최대 20건 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SearchHitDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    TechIntel_run: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 기술 동향을 지금 확인(관리자). 새 소식은 웹훅으로 알린다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TechIntelRunDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    TechIntel_setSource: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TechIntelSourceDto"];
            };
        };
        responses: {
            /** @description 기술의 동향 출처를 정한다(관리자). 둘 다 null이면 자동 연결로 돌아간다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TechIntelSourceViewDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    SystemStack_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 시스템 서버 구성(서버·구성 요소의 정확한 버전)과 버전별 지원 종료·취약점 (045) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SystemStackDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    SystemStack_save: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveSystemStackDto"];
            };
        };
        responses: {
            /** @description 서버 구성 전체 저장 — 관리자, 그 부문 아키텍트·수행팀. version이 다르면 409 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SystemStackDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    StackUsage_usage: {
        parameters: {
            query?: {
                /** @description 이 부문의 시스템만 */
                division?: "FIN" | "AIR" | "LOG" | "MOB";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 기술별로 모은 시스템 설치 버전과 기준선 수준·지원 종료·취약점 (049 기술 레이더). 볼 수 있는 부문만 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StackUsageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ClientSolutions_list: {
        parameters: {
            query?: {
                /** @description 사용 중지한 솔루션도 보인다 */
                includeRetired?: boolean;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 고객사 솔루션 전환 제약과 시스템별 전환 가능 범위 (064) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientSolutionsDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ClientSolutions_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveClientSolutionDto"];
            };
        };
        responses: {
            /** @description 만들기 — 관리자, 그 부문 아키텍트·수행팀 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientSolutionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ClientSolutions_suggest: {
        parameters: {
            query: {
                technologyId: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 서버 구성(045)에 이 기술이 깔린 그 고객사 시스템 — 사용 시스템 추천 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuggestedSystemDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ClientSolutions_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                solutionId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateClientSolutionDto"];
            };
        };
        responses: {
            /** @description 전체 저장. version이 다르면 409 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientSolutionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ClientSolutions_retire: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                solutionId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SolutionVersionDto"];
            };
        };
        responses: {
            /** @description 사용 중지(지우지 않는다). version이 다르면 409 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientSolutionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ClientSolutions_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                solutionId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SolutionVersionDto"];
            };
        };
        responses: {
            /** @description 되살리기. version이 다르면 409 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ClientSolutionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Radar_get: {
        parameters: {
            query?: {
                area?: components["schemas"]["ArchitectArea"];
                /** @description 고르면 전사 공통 + 그 부문, 부문 재정의 적용 */
                division?: "FIN" | "AIR" | "LOG" | "MOB";
                /** @description 고르면 그 고객사 맥락(053) — 고객사 부문 + 전사 공통 + 그 고객사 기준선, 고객사 항목이 앞선다 */
                clientId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 기술 기준표 — 카테고리 × 채택 수준, 재정의·충돌 표시 (FR-024~FR-026a) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RadarDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Radar_export: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BaselineExportDto"];
            };
        };
        responses: {
            /** @description 반출 시작 — 권한 확인·감사 후 워터마크 값 (FR-027) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineExportResultDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_list: {
        parameters: {
            query?: {
                area?: components["schemas"]["ArchitectArea"];
                status?: components["schemas"]["VersionStatus"];
                /** @description 이 부문이 범위에 든 기준선과 전사 공통 */
                division?: "FIN" | "AIR" | "LOG" | "MOB";
                /** @description 이 고객사 범위 문서만(053) */
                clientId?: string;
                /** @description 기준선 분류 또는 항목 카테고리 */
                termId?: string[];
                tag?: string[];
                /** @description ID·이름·개요·항목 기술 이름(별칭 포함) */
                q?: string;
                includeDeprecated?: boolean;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 기준선 목록 (FR-017·FR-018) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselinePageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateBaselineDto"];
            };
        };
        responses: {
            /** @description 기준선 초안 만들기 (FR-001·FR-002·FR-010) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedBaselineDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 현재 승인본(없으면 최신), 버전 이력, 참조 양방향 (FR-019) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_copy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CopyBaselineDto"];
            };
        };
        responses: {
            /** @description 승인본 내용으로 새 초안(053). 출처가 남는다 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedBaselineDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_version: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 유효 항목(상속·재정의·추가)과 사전 검사 포함 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_saveDraft: {
        parameters: {
            query?: never;
            header: {
                /** @description 버전 ETag */
                "If-Match": string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EditBaselineDraftDto"];
            };
        };
        responses: {
            /** @description 초안 저장(자동 저장 포함). 새 항목에 번호가 매겨진다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_groundsCandidates: {
        parameters: {
            query?: {
                q?: string;
            };
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 승인되고 기준선 범위를 덮는 원칙 (FR-008) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReferenceCandidateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_baseCandidates: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 같은 영역 전사 공통 승인 기준선 (FR-010a) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReferenceCandidateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_reviewerCandidates: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 작성자·편집자 제외, 범위 부문의 같은 영역 아키텍트 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CandidateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_requestReview: {
        parameters: {
            query?: never;
            header?: {
                /** @description 버전 ETag */
                "If-Match"?: string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RequestReviewDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_withdraw: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 작성 중으로 돌아감 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_addReviewers: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddReviewersDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_removeReviewer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
                userId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_decide: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecideDto"];
            };
        };
        responses: {
            /** @description 전원 승인이면 status=approved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_revise: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 이미 있는 개정 초안 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineVersionDto"];
                };
            };
            /** @description 새 개정 초안(번호·근거·기반 복사) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaselineVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_deprecate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BaselineDeprecationDto"];
            };
        };
        responses: {
            /** @description 폐기 검토 요청 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 승인된 적 없는 초안을 바로 폐기 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Baselines_clearNeedsReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClearNeedsReviewDto"];
            };
        };
        responses: {
            /** @description 재검토 완료 — 의견 필수 (FR-016) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdminAi_status: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description AI 기능 사용 가능 여부(메뉴·버튼 표시) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiStatusDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdminAi_view: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description AI 설정(FR-023) — 관리자 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiSettingsDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdminAi_update: {
        parameters: {
            query?: never;
            header: {
                /** @description 설정 etag */
                "If-Match": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateAiSettingsDto"];
            };
        };
        responses: {
            /** @description AI 설정 변경 — 전후 값 감사(FR-026) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiSettingsDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdminAi_summary: {
        parameters: {
            query: {
                from: string;
                to: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 품질 지표(FR-022) — 관리자·아키텍트, 원문 없음 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiMetricsDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_list: {
        parameters: {
            query?: {
                kind?: "advice" | "draft_check" | "proposal";
                status?: components["schemas"]["AiRequestStatus"];
                feedback?: "helpful" | "not_helpful" | "none";
                q?: string;
                /** @description audit.read만 */
                requesterId?: string;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 내 권고 이력(FR-020)과 오늘 사용 수 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiRequestPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateAdviceDto"];
            };
        };
        responses: {
            /** @description 권고 요청(비동기, 007 FR-001). 같은 입력이 10분 안에 끝났으면 그 요청(reused) */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedAiRequestDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_resolve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                seq: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResolveFindingDto"];
            };
        };
        responses: {
            /** @description 초안 점검 지적 무시·되돌림(FR-016) — 요청자 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 진행·범위 제안·결과(폴링, FR-027). 요청자·audit.read */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiRequestDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_scope: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConfirmScopeDto"];
            };
        };
        responses: {
            /** @description 범위 확인·수정 → 조사 시작(US1-1) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_cancel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 범위 확인 대기 중 취소 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_regenerate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 다시 생성(FR-004) — 한도에 포함 */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedAiRequestDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_preview: {
        parameters: {
            query: {
                /** @description 쉼표로 이은 권고 항목 키(P-1,T-2) */
                claims: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description ADR 초안 미리보기 — 아무것도 만들지 않음(US5-1) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrDraftPreviewDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_createAdr: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdrDraftPreviewDto"];
            };
        };
        responses: {
            /** @description 확인한 미리보기로 ADR 초안 만들기(FR-017) — 004 규칙·권한 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedAdrDraftDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_apply: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RecordApplicationDto"];
            };
        };
        responses: {
            /** @description 근거 추가 출처 기록(FR-018·FR-019) — 초안 저장 뒤 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_feedback: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FeedbackDto"];
            };
        };
        responses: {
            /** @description 평가 남기기·고치기(FR-021) — 요청자 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_followUp: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 050 권고 이후 추적: 기술 판정·제안 방향·정해야 할 것이 ADR로 결정됐는지(지금 상태) — 요청자·audit.read */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FollowUpDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Advisor_trace: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 조사 기록(도구 호출, FR-013) — 요청자·audit.read */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ToolCallDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdvisorDrafts_provenance: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 이 버전에 남은 AI 제안 출처(FR-019) — 산출물을 볼 수 있는 사람 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProvenanceDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdvisorDrafts_lastCheck: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 초안의 마지막 AI 점검 시각·남은 지적 수(FR-015) — 초안을 볼 수 있는 사람 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LastCheckDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdvisorJudgments_responseDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 069 요구사항 원칙의 대응 전략 초안을 AI가 쓴다. 저장하지 않는다(사람이 골라 넣는다) — 그 초안을 고칠 수 있는 사람 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResponseDraftDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdvisorJudgments_scores: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description ADR 초안 점검의 기준표 점수(011 US3) — 요청을 볼 수 있는 사람. 판정이 없었으면 board=null */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DraftScoresDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdvisorJudgments_latest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 평가 버전의 마지막 AI 사전 판정(011 US4) — 평가 내용을 볼 수 있는 사람(영업 제외) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CompliancePrejudgmentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdvisorJudgments_run: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 자가 점검 답변마다 판정 보기를 고르고 신뢰도를 붙인다(011 US4). 판정은 바꾸지 않는다 — 이 버전을 판정할 수 있는 사람 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CompliancePrejudgmentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdvisorInsights_samples: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 화면 예시 문장(047) — 로그인한 누구나. 비었거나 하루가 지났으면 뒤에서 새로 만든다(이번 응답은 기다리지 않음) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiSamplesDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdvisorInsights_knowledgeGaps: {
        parameters: {
            query?: {
                /** @description 최근 며칠의 끝난 권고 */
                days?: 30 | 90 | 180 | 365;
                division?: components["schemas"]["DivisionCode"];
                stage?: components["schemas"]["AdviceStage"];
                /** @description 관심사 이름·정해야 할 것 검색(띄어쓰기·대소문자 무시) */
                q?: string;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 사내 지식 공백 지도(048) — 아키텍트는 자기 부문, 관리자·감사자는 전체. 요청 원문·요청자는 내지 않는다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["KnowledgeGapsDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Attachments_issue: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IssueAttachmentDto"];
            };
        };
        responses: {
            /** @description 업로드 준비 — 서명 업로드 URL(FR-001a, research R4) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IssuedAttachmentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Attachments_confirm: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 올린 뒤 확인: 형식·크기·쪽 수·암호 검사, 가림 개수 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AttachmentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Attachments_download: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 원본 서명 URL(5분)로 이동 — 업로더·감사자만(FR-001b) */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Chat_ask: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AskChatDto"];
            };
        };
        responses: {
            /** @description SSE: turn → step·delta → answer 또는 error. 15초마다 ": ping". 끊겨도 서버는 끝까지 만들고 저장한다(GET /chat/turns/{id}로 이어 보기) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": components["schemas"]["ChatTurnEventDto"] | components["schemas"]["ChatStepEventDto"] | components["schemas"]["ChatDeltaEventDto"] | components["schemas"]["ChatAnswerEventDto"] | components["schemas"]["ChatErrorEventDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Chat_turn: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 질문 하나의 지금 상태(폴링·다시 열기). 본인·audit.read */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChatTurnDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Chat_stop: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 진행 중인 답 멈추기(FR-009). 이미 끝났으면 그대로 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Chat_feedback: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChatFeedbackDto"];
            };
        };
        responses: {
            /** @description 답 평가(FR-026). null이면 지움 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Chat_conversations: {
        parameters: {
            query?: {
                limit?: number;
                /** @description 이 시각 이전(lastTurnAt) 커서 */
                before?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 내 대화 목록(보관 제외, 최근순)과 오늘 사용량 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConversationPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Chat_conversation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 대화와 모든 질문·답. 본인·audit.read */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConversationDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Chat_archive: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 보관(목록에서 숨김, 삭제 아님, FR-017). 본인만 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Chat_context: {
        parameters: {
            query: {
                kind: "artifact" | "project" | "system" | "advice";
                ref: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 맥락 칩 풀기(FR-010~FR-013). 볼 수 없으면 404 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChatContextChipDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_adrPreview: {
        parameters: {
            query?: {
                /** @description 확정판 번호(없으면 최근 확정판) */
                release?: number;
            };
            header?: never;
            path: {
                id: string;
                key: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 060 확정판 핵심 결정 → ADR 초안 미리보기. 아무것도 만들지 않음 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalAdrPreviewDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_createAdr: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProposalAdrDraftDto"];
            };
        };
        responses: {
            /** @description 060 확인한 미리보기로 ADR 초안 만들기 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedAdrDraftDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_view: {
        parameters: {
            query?: {
                /** @description 056 확정판 번호(없으면 지금 초안) */
                release?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 제안 초안: 골격·장·추적표·점검 지적·가정/질문 상태·확정판. release면 그 확정판 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalViewDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_updateItem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProposalUpdateItemDto"];
            };
        };
        responses: {
            /** @description 056 가정·질문 상태 바꾸기(반영은 따로) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalItemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_applyPreview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 056 반영 대기 항목과 영향 장 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalApplyPreviewDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_apply: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProposalApplyFollowupDto"];
            };
        };
        responses: {
            /** @description 056 변경 반영(고른 장을 새 판으로, 비동기) */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalApplyStartedDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_suggest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProposalSuggestFollowupDto"];
            };
        };
        responses: {
            /** @description 056 회의록에서 답 후보 찾기(저장하지 않음) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalFollowupSuggestionsDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_releases: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 056 확정판 목록(최신 먼저) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalReleaseDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_release: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ProposalCreateReleaseDto"];
            };
        };
        responses: {
            /** @description 056 확정판 만들기. 경고가 있으면 409(warnings) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalReleaseDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_compare: {
        parameters: {
            query: {
                from: number;
                /** @description 없으면 지금 초안 */
                to?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 056 확정판 비교(to 없으면 지금 초안) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalComparisonDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_rewrite: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RewriteSectionDto"];
            };
        };
        responses: {
            /** @description 장 하나 다시 쓰기(새 판, 비동기) */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RewriteStartedDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Proposal_export: {
        parameters: {
            query: {
                format: "md" | "csv";
                /** @description 장 하나만(md) */
                section?: string;
                /** @description 056 확정판 번호 */
                release?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 마크다운(장 전체 또는 하나) 또는 요구사항 추적표 CSV */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/markdown": string;
                    "text/csv": string;
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/markdown": components["schemas"]["ProblemDto"];
                    "text/csv": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/markdown": components["schemas"]["ProblemDto"];
                    "text/csv": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/markdown": components["schemas"]["ProblemDto"];
                    "text/csv": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/markdown": components["schemas"]["ProblemDto"];
                    "text/csv": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectOutline_view: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 제안서 목차, 이 프로젝트 원칙, AI 초안. 프로젝트를 볼 수 있는 사람 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectOutlineDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectOutline_save: {
        parameters: {
            query?: never;
            header: {
                /** @description 목차 etag(처음이면 "0") */
                "If-Match": string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveOutlineDto"];
            };
        };
        responses: {
            /** @description 목차를 통째로 저장 — 관리자·부문 아키텍트·리드·PM·그 부문 영업 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SavedOutlineDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectOutline_startDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StartOutlineDraftDto"];
            };
        };
        responses: {
            /** @description AI가 목차 초안을 쓰기 시작한다. 저장된 목차는 바뀌지 않는다 — 결과는 GET의 draft로 읽는다 */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StartedOutlineDraftDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectOutline_discardDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                draftId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description AI 초안을 버린다 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectOutline_startContents: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StartOutlineContentDto"];
            };
        };
        responses: {
            /** @description AI가 고른 줄의 캐치프레이즈와 장표를 쓴다. 있던 내용은 되돌릴 수 있게 남긴다 */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StartedOutlineContentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectOutline_saveContent: {
        parameters: {
            query?: never;
            header: {
                /** @description 그 줄 내용의 etag(처음이면 "0") */
                "If-Match": string;
            };
            path: {
                id: string;
                rowId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveOutlineContentDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OutlineContentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectOutline_undoContent: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                rowId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description AI가 다시 쓰기 전 내용과 맞바꾼다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OutlineContentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectOutline_export: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 저장된 목차의 조견표(요구사항 ↔ 제안서 장·절)와 목차 시트 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": string;
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProposalShelf_list: {
        parameters: {
            query?: {
                /** @description 프로젝트 이름·코드, 고객사 */
                q?: string;
                /** @description true 시작한 제안서만, false 아직 없는 진행 프로젝트만 */
                started?: boolean;
                /** @description 한 프로젝트만 */
                projectId?: string;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 볼 수 있는 프로젝트의 제안서와 진행. 시작한 것은 최근에 고친 순 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProposalShelfDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceTemplates_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 평가표 목록 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TemplateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceTemplates_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateTemplateDto"];
            };
        };
        responses: {
            /** @description 평가표 만들기 — 관리자·아키텍트 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TemplateDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceTemplates_get: {
        parameters: {
            query?: {
                versionNo?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 평가표 상세(근거 변경 표시) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TemplateDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceTemplates_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateTemplateDto"];
            };
        };
        responses: {
            /** @description 이름·설명·사용 여부(삭제 없음) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TemplateDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceTemplates_publish: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishTemplateDto"];
            };
        };
        responses: {
            /** @description 평가표 항목 저장 = 새 버전 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TemplateVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceTemplates_publishLine: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishLineDto"];
            };
        };
        responses: {
            /** @description 결재선 틀 저장 = 새 버전 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApprovalLineDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceCampaigns_list: {
        parameters: {
            query?: {
                status?: "draft" | "open" | "closed";
                division?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 평가 회차 목록(최근 순) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CampaignDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceCampaigns_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CampaignInputDto"];
            };
        };
        responses: {
            /** @description 회차 만들기 — 관리자, 아키텍트(자기 부문) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CampaignDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceCampaigns_assigneeOptions: {
        parameters: {
            query: {
                /** @description 시스템 ID 목록 */
                systemId: string[];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 배정 표 선택지(부문 아키텍트·수행팀, 기본 담당) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssigneeOptionDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceCampaigns_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 회차 상세(대상·평가 진행) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CampaignDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceCampaigns_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CampaignInputDto"];
            };
        };
        responses: {
            /** @description 회차 고치기 — 준비 중은 전부, 진행 중은 이름·마감일만 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CampaignDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceCampaigns_targetOptions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 대상 배정 표 선택지(부문 시스템·담당 후보·기본 담당) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TargetOptionsDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceCampaigns_start: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 회차 시작 — 대상마다 CMP v1, 버전 고정, 멱등 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StartResultDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceCampaigns_addTargets: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddTargetsDto"];
            };
        };
        responses: {
            /** @description 대상 더하기 — 진행 중이면 그 대상만 평가 생성 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StartResultDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceCampaigns_close: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 회차 종료 — 관리자 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_list: {
        parameters: {
            query?: {
                /** @description uuid 또는 adhoc(수시) */
                campaignId?: string;
                division?: string;
                systemId?: string;
                stage?: "draft" | "self_submitted" | "in_review" | "approved" | "waived" | "rejected" | "superseded" | "discarded";
                grade?: "compliant" | "partial" | "noncompliant" | "none";
                needsReview?: boolean;
                openActions?: boolean;
                overdue?: boolean;
                /** @description 기한 지난 시정 조치가 있는 평가 */
                overdueActions?: boolean;
                /** @description 만든 날짜 시작(수시 기간) */
                from?: string;
                to?: string;
                groundCode?: string;
                groundItemNo?: number;
                q?: string;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 평가 목록(영업은 결재 요청 이후 진행 모양만) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_createAdhoc: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateAdhocDto"];
            };
        };
        responses: {
            /** @description 수시 평가 만들기 — 시스템 부문 아키텍트 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedAssessmentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 상세(영업은 kind = progress, 결재 요청 전이면 404) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_reassign: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssigneesDto"];
            };
        };
        responses: {
            /** @description 평가 담당·자가 점검 담당 변경 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_version: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 버전 하나 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_saveSelfCheck: {
        parameters: {
            query?: never;
            header: {
                /** @description 버전 ETag */
                "If-Match": string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveSelfCheckDto"];
            };
        };
        responses: {
            /** @description 자가 점검 저장(자동 저장) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_submit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 자가 점검 제출 — 응답 잠금, 평가 담당에게 할 일 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_returnSelfCheck: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReturnSelfCheckDto"];
            };
        };
        responses: {
            /** @description 자가 점검 보완 요청 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_saveJudgment: {
        parameters: {
            query?: never;
            header: {
                /** @description 버전 ETag */
                "If-Match": string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveJudgmentDto"];
            };
        };
        responses: {
            /** @description 판정 저장(자동 저장) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_evidenceCandidates: {
        parameters: {
            query?: {
                key?: string;
            };
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 항목별 참고 증빙(볼 수 있는 리뷰·ADR만) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EvidenceCandidatesDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_readiness: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 사전 검사·점수 미리보기·예외 결재자 요건 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentReadinessDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_stageCandidates: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 단계별 결재자 후보 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CmpStageCandidatesDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_request: {
        parameters: {
            query?: never;
            header?: {
                /** @description 버전 ETag */
                "If-Match"?: string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CmpRequestStagesDto"];
            };
        };
        responses: {
            /** @description 결재 요청 — 1단계 결재자에게 할 일 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_withdraw: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 결재 요청 철회 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_replaceReviewer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
                order: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CmpReplaceReviewerDto"];
            };
        };
        responses: {
            /** @description 단계 결재자 재지정 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_decide: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CmpDecideDto"];
            };
        };
        responses: {
            /** @description 현재 단계 결재 — 마지막 단계 승인 시 재검사 후 approved·waived */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_compare: {
        parameters: {
            query: {
                from: number;
                to?: number;
                other?: string;
            };
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 버전 비교 또는 같은 시스템 다른 평가와 비교 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AssessmentCompareDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_export: {
        parameters: {
            query?: {
                versionNo?: number;
            };
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 인쇄용 반출 기록 — 아키텍트·관리자 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExportStampDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_revise: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 재평가 — 새 버전 초안 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RevisedDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_discard: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInputDto"];
            };
        };
        responses: {
            /** @description 미승인 평가 폐기 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceAssessments_reviewCompletion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewCompletionInputDto"];
            };
        };
        responses: {
            /** @description 재검토 완료 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceActions_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 시정 조치 목록 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActionDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceActions_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ActionInputDto"];
            };
        };
        responses: {
            /** @description 시정 조치 만들기 — 판정자·결재자, 미준수 항목에만 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceActions_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                no: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 시정 조치 하나(이력 포함) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceActions_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                no: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ActionInputDto"];
            };
        };
        responses: {
            /** @description 고치기·담당자·기한 변경 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceActions_transition: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                no: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ActionTransitionDto"];
            };
        };
        responses: {
            /** @description 조치함·종결·다시 열기 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceDashboard_get: {
        parameters: {
            query?: {
                /** @description uuid 또는 adhoc(수시) */
                campaignId?: string;
                from?: string;
                to?: string;
                division?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 현황판 — 볼 수 있는 평가만 집계 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DashboardDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceDashboard_grounds: {
        parameters: {
            query?: {
                itemNo?: number;
                value?: "noncompliant" | "exception";
            };
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 원칙·기준선 항목 역조회 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GroundJudgmentsDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceDashboard_system: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                systemId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 시스템 컴플라이언스 — 추이·유효 예외·열린 시정 조치 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SystemComplianceDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ComplianceDashboard_summary: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 회차 요약 인쇄 데이터(반출 기록) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CampaignSummaryDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_list: {
        parameters: {
            query?: {
                status?: "draft" | "in_review" | "approved" | "rejected" | "waived" | "superseded" | "deprecated" | "proposal";
                /** @description 이 부문이 범위에 든 ADR과 전사 공통 */
                division?: "FIN" | "AIR" | "LOG" | "MOB";
                /** @description 이 고객사 범위 문서만(053) */
                clientId?: string;
                area?: components["schemas"]["ArchitectArea"];
                systemId?: string;
                technologyId?: string;
                termId?: string;
                tag?: string;
                q?: string;
                /** @description 대체·폐기 포함 */
                includeRetired?: boolean;
                /** @description 007 프로젝트 `{부문}/{코드}` 또는 none */
                project?: string;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description ADR 목록 (FR-019·FR-020) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateAdrDto"];
            };
        };
        responses: {
            /** @description ADR 초안 만들기. 아키텍트가 아니면 제안 (FR-001·FR-002) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedAdrDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_copy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CopyAdrDto"];
            };
        };
        responses: {
            /** @description 승인본 내용으로 새 초안(053). 출처가 남는다 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedAdrDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_export: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdrExportDto"];
            };
        };
        responses: {
            /** @description ADR 하나 반출 — 아키텍트·관리자, 감사 (FR-031) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrExportResultDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_timeline: {
        parameters: {
            query?: {
                systemId?: string;
                technologyId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 시스템 또는 기술 하나의 결정 타임라인 (FR-027) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrTimelineEventDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_graph: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 관계 보기 — 대체 사슬·근거·같은 기술 ADR, 최대 50노드 (FR-026) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrGraphDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_technologyDecisionCounts: {
        parameters: {
            query: {
                /** @description 쉼표로 구분한 기술 ID(최대 100개) */
                ids: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 기술별 "이 기술을 다룬 결정" 건수 — 볼 수 있는 승인 ADR, 0건은 생략 (FR-025) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: number;
                    };
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_technologyDecisions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 이 기술을 다룬 승인 ADR — 대체·폐기 구분 (FR-025) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrSummaryDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 현재 승인본(없으면 최신), 버전 이력, 대체 관계, 참조 산출물 (FR-021) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_version: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 버전 본문·근거·기준선 대비·사전 검사 (FR-022) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_saveDraft: {
        parameters: {
            query?: never;
            header: {
                /** @description 버전 ETag */
                "If-Match": string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EditAdrDraftDto"];
            };
        };
        responses: {
            /** @description 초안 저장(자동 저장 포함). 새 대안에 번호가 매겨진다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_takeover: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 제안 넘겨받기 — 범위·영역 아키텍트가 담당자가 됨 (FR-001a) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_returnProposal: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReturnProposalDto"];
            };
        };
        responses: {
            /** @description 제안 돌려보내기 — 사유 10자 이상, 제안 폐기 + 작성자 알림 (FR-001a) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_supersedeDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 이 ADR을 대체하는 새 ADR 초안 — 내용 복사 + supersedes 지정 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedAdrDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_groundsCandidates: {
        parameters: {
            query?: {
                q?: string;
                kind?: "principle" | "baseline";
            };
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 근거 후보 — 승인 원칙 버전, 승인 기준선 버전과 유효 항목 (FR-006) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GroundCandidateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_supersedeCandidates: {
        parameters: {
            query?: {
                q?: string;
                kind?: "principle" | "baseline";
            };
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 대체할 ADR 후보 — 자기·이미 대체됨·순환 제외 (FR-016) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SupersedeCandidateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_reviewerCandidates: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 작성자·편집자 제외, 주 영역·범위 아키텍트 + 기준선 검토자 요건 아키텍트 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CandidateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_requestReview: {
        parameters: {
            query?: never;
            header?: {
                /** @description 버전 ETag */
                "If-Match"?: string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdrRequestReviewDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_withdraw: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 작성 중으로 돌아감 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_addReviewers: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddReviewersDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_removeReviewer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
                userId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_decide: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecideDto"];
            };
        };
        responses: {
            /** @description 전원 승인이면 status=approved, 대체 적용 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_revise: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 이미 있는 개정 초안 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrVersionDto"];
                };
            };
            /** @description 새 개정 초안(근거·대체 복사, 결정 고정) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdrVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_deprecate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdrDeprecationDto"];
            };
        };
        responses: {
            /** @description 폐기 검토 요청 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 승인된 적 없는 초안을 바로 폐기 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Adrs_clearNeedsReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdrClearNeedsReviewDto"];
            };
        };
        responses: {
            /** @description 재검토 완료 — 같은 영역 아키텍트, 의견 10자 이상 (FR-018) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdrImport_reserve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ImportUploadDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ImportUploadIssuedDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdrImport_preview: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ImportPreviewInputDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ImportPreviewDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    AdrImport_commit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                importId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ImportCommitRowDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_list: {
        parameters: {
            query?: {
                status?: "draft" | "in_review" | "approved" | "rejected" | "discarded";
                result?: "pass" | "conditional";
                division?: "COMMON" | "FIN" | "AIR" | "LOG" | "MOB";
                systemId?: string;
                cycleId?: string;
                gateId?: string;
                needsReview?: boolean;
                openFindings?: boolean;
                q?: string;
                /** @description 007 프로젝트 `{부문}/{코드}` 또는 none */
                project?: string;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 리뷰 목록 (FR-030·FR-031) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateReviewDto"];
            };
        };
        responses: {
            /** @description 리뷰 초안 만들기 (FR-006~FR-008) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedReviewDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_groundCandidates: {
        parameters: {
            query?: {
                q?: string;
                systemId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 근거 후보(승인 원칙·기준선·ADR, 시스템 ADR 우선) (FR-010) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewGroundCandidateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 상세(영업은 kind = progress) (FR-032) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_version: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 버전 하나 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_save: {
        parameters: {
            query?: never;
            header: {
                /** @description 버전 ETag */
                "If-Match": string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveReviewDraftDto"];
            };
        };
        responses: {
            /** @description 초안 저장(자동 저장) (FR-009~FR-012) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_readinessOf: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 사전 검사 (FR-014·FR-015) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReadinessDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_stageCandidates: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 단계별 결재자 후보 (FR-016) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StageCandidatesDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_request: {
        parameters: {
            query?: never;
            header?: {
                /** @description 버전 ETag */
                "If-Match"?: string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RequestStagesDto"];
            };
        };
        responses: {
            /** @description 결재 요청 — 1단계 결재자에게 할 일 (FR-014·FR-016) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_withdraw: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 결재 요청 철회 (FR-020) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_replace: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
                order: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReplaceStageReviewerDto"];
            };
        };
        responses: {
            /** @description 단계 결재자 재지정 (FR-020) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_decide: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewDecideDto"];
            };
        };
        responses: {
            /** @description 현재 단계 결재 (FR-017~FR-019) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_revise: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 재리뷰 — 새 버전 초안 (FR-028) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_discard: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonDto"];
            };
        };
        responses: {
            /** @description 미승인 리뷰 폐기 (FR-029) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_complete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewCompletionDto"];
            };
        };
        responses: {
            /** @description 재검토 완료 (FR-027) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_compare: {
        parameters: {
            query: {
                from: number;
                to: number;
            };
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 버전 비교 (FR-032) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewCompareDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_export: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewExportDto"];
            };
        };
        responses: {
            /** @description 인쇄용 반출 기록 (FR-038) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewExportResultDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_findingsOf: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 지적사항 (FR-022) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FindingDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_addFinding: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FindingInputDto"];
            };
        };
        responses: {
            /** @description 지적사항 만들기 (FR-022·FR-024) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FindingDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_findingAssignees: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 지적사항 조치 담당자 후보 (FR-022) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserRefDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_updateFinding: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                no: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateFindingDto"];
            };
        };
        responses: {
            /** @description 열린 지적사항 고치기 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FindingDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_transition: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                no: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FindingTransitionDto"];
            };
        };
        responses: {
            /** @description 조치함·종결·다시 열기·수용 (FR-023·FR-025) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FindingDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_cyclesOf: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                systemId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 시스템의 리뷰 회차 (FR-006a) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CycleDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_updateCycle: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cycleId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateCycleDto"];
            };
        };
        responses: {
            /** @description 회차 이름·기간·종료 (부문 아키텍트·관리자) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CycleDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Reviews_gates: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                cycleId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 회차의 게이트 현황 (FR-033) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GateStatusDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Gates_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 게이트 목록(순서대로) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Gates_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateGateDto"];
            };
        };
        responses: {
            /** @description 게이트 만들기 (관리자) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GateDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Gates_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderGatesDto"];
            };
        };
        responses: {
            /** @description 게이트 순서 바꾸기 (관리자) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Gates_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                gateId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateGateDto"];
            };
        };
        responses: {
            /** @description 게이트 고치기·사용 중지 (관리자). 삭제는 없다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GateDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Gates_checklist: {
        parameters: {
            query?: {
                versionNo?: number;
            };
            header?: never;
            path: {
                gateId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 현재(또는 versionNo) 체크리스트 템플릿 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChecklistVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Gates_publishChecklist: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                gateId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishChecklistDto"];
            };
        };
        responses: {
            /** @description 새 체크리스트 버전 발행 (관리자·아키텍트) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChecklistVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Gates_line: {
        parameters: {
            query?: {
                versionNo?: number;
            };
            header?: never;
            path: {
                gateId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 현재(또는 versionNo) 결재선 틀 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApprovalLineVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Gates_publishLine: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                gateId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishApprovalLineDto"];
            };
        };
        responses: {
            /** @description 새 결재선 틀 버전 발행 (관리자·아키텍트) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApprovalLineVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Catalog_read: {
        parameters: {
            query?: {
                /** @description 이 부문과 전사 공통 원칙만 */
                division?: "FIN" | "AIR" | "LOG" | "MOB";
                /** @description 067 프로젝트 `{부문}/{코드}` 또는 none */
                project?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 볼 수 있는 최신 승인본, 영역별 카탈로그 순서 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogAreaDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Catalog_move: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CatalogMoveDto"];
            };
        };
        responses: {
            /** @description 옮김 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Catalog_export: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ExportRequestDto"];
            };
        };
        responses: {
            /** @description 반출 기록 후 워터마크 값과 내용 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExportResultDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_list: {
        parameters: {
            query?: {
                area?: components["schemas"]["ArchitectArea"];
                status?: components["schemas"]["VersionStatus"];
                /** @description 이 부문이 범위에 든 원칙과 전사 공통 */
                division?: "FIN" | "AIR" | "LOG" | "MOB";
                /** @description 이 고객사 범위 문서만(053) */
                clientId?: string;
                /** @description 067 프로젝트 `{부문}/{코드}` 또는 none */
                project?: string;
                termId?: string[];
                tag?: string[];
                q?: string;
                includeDeprecated?: boolean;
                page?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrinciplePageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreatePrincipleDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedPrincipleDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrincipleDetailDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_copy: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CopyPrincipleDto"];
            };
        };
        responses: {
            /** @description 승인본 내용으로 새 초안(053). 출처가 남는다 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreatedPrincipleDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_version: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrincipleVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_saveDraft: {
        parameters: {
            query?: never;
            header: {
                /** @description 버전 ETag */
                "If-Match": string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EditPrincipleDraftDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrincipleVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_candidates: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 작성자·편집자 제외, 범위 부문의 같은 영역 아키텍트 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CandidateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_requestReview: {
        parameters: {
            query?: never;
            header?: {
                /** @description 버전 ETag */
                "If-Match"?: string;
            };
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RequestReviewDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrincipleVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_withdraw: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 작성 중으로 돌아감 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_addReviewers: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddReviewersDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrincipleVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_removeReviewer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
                userId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrincipleVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_decide: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
                versionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DecideDto"];
            };
        };
        responses: {
            /** @description 전원 승인이면 status=approved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrincipleVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_revise: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 이미 있는 개정 초안 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrincipleVersionDto"];
                };
            };
            /** @description 새 개정 초안 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrincipleVersionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Principles_deprecate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeprecationRequestDto"];
            };
        };
        responses: {
            /** @description 폐기 검토 요청 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 승인된 적 없는 초안을 바로 폐기 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Project_list: {
        parameters: {
            query?: {
                q?: string;
                division?: components["schemas"]["DivisionCode"];
                /** @description 053 이 고객사의 프로젝트만 */
                clientId?: string;
                status?: components["schemas"]["ProjectStatus"];
                page?: number;
                limit?: number;
                phase?: components["schemas"]["ProjectPhase"];
                health?: components["schemas"]["ProjectHealthLevel"];
                /** @description health = 진행 → 위험·주의·양호 → 신호 수 → 가까운 게이트 기한 → 최근 활동 */
                sort?: components["schemas"]["ProjectSort"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 프로젝트 포트폴리오 — 부문 읽기 권한 범위(007 FR-030). 줄마다 단계·건강·다음 게이트·수(012 FR-006). 기본 정렬 = 진행 → 건강 → 가까운 게이트 기한 → 최근 활동 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectPageDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Project_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateProjectDto"];
            };
        };
        responses: {
            /** @description 프로젝트 등록 — 관리자·그 부문 아키텍트. 코드 중복 409 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Project_nextCode: {
        parameters: {
            query: {
                division: components["schemas"]["DivisionCode"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 새 프로젝트에 붙일 다음 코드(부문-연도-일련번호) — 그 부문 프로젝트를 관리할 수 있는 사람만 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NextProjectCodeDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Project_candidates: {
        parameters: {
            query: {
                division: components["schemas"]["DivisionCode"];
                role: "lead" | "pm";
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 리드 아키텍트·PM 후보(012 FR-002) — 그 부문 프로젝트를 관리할 수 있는 사람만 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberCandidateDto"][];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Project_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 프로젝트(관련 시스템·단계·팀·게이트 계획). 모아 보기는 /overview */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Project_update: {
        parameters: {
            query?: never;
            header: {
                /** @description 프로젝트 etag */
                "If-Match": string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateProjectDto"];
            };
        };
        responses: {
            /** @description 수정·종료 — If-Match(etag). 부문은 바꿀 수 없다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Project_overview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 프로젝트 허브(012 FR-003): 게이트 진행·결정·기술 적합성·컴플라이언스·AI 권고·활동·건강 이유. 각 항목은 원래 산출물 열람 규칙을 따른다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectOverviewDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectDocuments_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 문서마다 최신 판과 지난 판. 프로젝트를 볼 수 있는 사람 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectDocumentListDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectDocuments_issue: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IssueProjectDocumentDto"];
            };
        };
        responses: {
            /** @description 업로드 준비 — 서명 업로드 URL. seriesId를 주면 그 문서의 새 판. 관리자·부문 아키텍트·리드 아키텍트·PM */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IssuedProjectDocumentDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectDocuments_confirm: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                documentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 올린 뒤 확인: 형식·크기·해시. 실패하면 자리를 지운다 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectDocumentRevisionDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectDocuments_download: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                documentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 원본 서명 URL(5분)로 이동 — 감사 기록에 남는다 */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    ProjectDocuments_archive: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                documentId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 그 판 보관 — 목록에서 빠지고 파일·기록은 남는다 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description RFC 9457 Problem Details */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
            /** @description RFC 9457 Problem Details */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProblemDto"];
                };
            };
        };
    };
    Health_health: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthDto"];
                };
            };
            /** @description DB에 닿지 않음 */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthDto"];
                };
            };
        };
    };
}
