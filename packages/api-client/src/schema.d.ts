export interface paths {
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
    "/api/v1/auth/signup/code": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Auth_signupCode"];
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
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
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
        /** @enum {string} */
        DivisionCode: "COMMON" | "FIN" | "AIR" | "LOG" | "MOB";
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
        SignupRequestDto: {
            /** Format: email */
            email: string;
            name: string;
            /**
             * @description 휴대폰 번호. 인증 코드를 문자로 받는다
             * @example 010-1234-5678
             */
            phone: string;
            /** @description 소속 팀 코드(GET /org) */
            teamCode: string;
            /** @description 선택 항목 */
            jobTitle?: string;
        };
        CodeSentDto: {
            /**
             * @description 문자를 보낸 번호(가운데 가림)
             * @example 010-****-5678
             */
            sentTo: string;
        };
        SignupVerifyDto: {
            /** Format: email */
            email: string;
            /** @description 이메일로 받은 코드 */
            emailCode: string;
            /** @description 문자로 받은 코드 */
            smsCode: string;
        };
        EmailRequestDto: {
            /** Format: email */
            email: string;
        };
        VerifyRequestDto: {
            /** Format: email */
            email: string;
            code: string;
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
    Auth_signupCode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SignupRequestDto"];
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
}
