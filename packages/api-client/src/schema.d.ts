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
}
