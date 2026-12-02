-- CreateEnum
CREATE TYPE "AiChatStatus" AS ENUM ('streaming', 'completed', 'stopped', 'failed');

-- AlterEnum
ALTER TYPE "AiAgentPhase" ADD VALUE 'chat';

-- AlterTable
ALTER TABLE "ai_settings" ADD COLUMN     "chat_daily_limit" INTEGER NOT NULL DEFAULT 50;

-- AlterTable
ALTER TABLE "ai_tool_call" ADD COLUMN     "turn_id" UUID,
ALTER COLUMN "request_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "ai_conversation" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "turn_count" INTEGER NOT NULL DEFAULT 0,
    "last_turn_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_chat_turn" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "status" "AiChatStatus" NOT NULL DEFAULT 'streaming',
    "failure" "AiFailure",
    "question_text" TEXT NOT NULL,
    "redactions" JSONB NOT NULL DEFAULT '{}',
    "context" JSONB NOT NULL DEFAULT '[]',
    "answer_text" TEXT NOT NULL DEFAULT '',
    "answer" JSONB,
    "technology_facts" JSONB NOT NULL DEFAULT '[]',
    "provider" "AiProvider",
    "model" VARCHAR(80),
    "fallback_used" BOOLEAN NOT NULL DEFAULT false,
    "limit_reached" BOOLEAN NOT NULL DEFAULT false,
    "verified_rate" REAL,
    "removed_citations" INTEGER NOT NULL DEFAULT 0,
    "feedback" "AiFeedback",
    "prompt_version" VARCHAR(20) NOT NULL,
    "stop_requested_at" TIMESTAMPTZ,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_chat_turn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_conversation_owner_idx" ON "ai_conversation"("owner_id", "archived_at", "last_turn_at" DESC);

-- CreateIndex
CREATE INDEX "ai_chat_turn_owner_created_idx" ON "ai_chat_turn"("owner_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ai_chat_turn_conversation_seq_key" ON "ai_chat_turn"("conversation_id", "seq");

-- AddForeignKey
ALTER TABLE "ai_tool_call" ADD CONSTRAINT "ai_tool_call_turn_id_fkey" FOREIGN KEY ("turn_id") REFERENCES "ai_chat_turn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_chat_turn" ADD CONSTRAINT "ai_chat_turn_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 008 제약(data-model): Prisma 스키마로 표현할 수 없는 것
ALTER TABLE "ai_tool_call" ADD CONSTRAINT "ai_tool_call_owner_one" CHECK (num_nonnulls("request_id", "turn_id") = 1);
CREATE UNIQUE INDEX "ai_tool_call_turn_seq_key" ON "ai_tool_call"("turn_id", "seq") WHERE "turn_id" IS NOT NULL;
CREATE UNIQUE INDEX "ai_chat_turn_one_streaming" ON "ai_chat_turn"("conversation_id") WHERE "status" = 'streaming';
ALTER TABLE "ai_chat_turn" ADD CONSTRAINT "ai_chat_turn_question_length" CHECK (char_length("question_text") BETWEEN 1 AND 4000);
ALTER TABLE "ai_chat_turn" ADD CONSTRAINT "ai_chat_turn_verified_rate" CHECK ("verified_rate" IS NULL OR "verified_rate" BETWEEN 0 AND 1);
ALTER TABLE "ai_chat_turn" ADD CONSTRAINT "ai_chat_turn_seq_positive" CHECK ("seq" >= 1);
ALTER TABLE "ai_conversation" ADD CONSTRAINT "ai_conversation_turn_count" CHECK ("turn_count" >= 0);
ALTER TABLE "ai_settings" ADD CONSTRAINT "ai_settings_chat_daily_limit" CHECK ("chat_daily_limit" BETWEEN 1 AND 500);
