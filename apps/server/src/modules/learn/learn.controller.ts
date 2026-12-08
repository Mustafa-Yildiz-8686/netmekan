import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  AddCardSchema,
  CreateDeckSchema,
  EducationInputSchema,
  QuizAttemptSchema,
  ReviewCardSchema,
  ReviewCourseSchema,
  type AddCard,
  type CourseDetail,
  type CourseList,
  type CreateDeck,
  type Deck,
  type DueCard,
  type EducationInput,
  type LessonView,
  type QuizAttemptInput,
  type QuizResult,
  type ReviewCard,
  type ReviewCourse,
  type UniversityList,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { LearnService } from "./learn.service.js";

@Controller()
export class LearnController {
  constructor(private readonly learn: LearnService) {}

  @Public()
  @Get("learn/courses")
  courses(@Req() request: FastifyRequest): Promise<CourseList> {
    return this.learn.courses(request.auth ?? null);
  }

  @Public()
  @Get("learn/courses/:slug")
  course(@Param("slug") slug: string, @Req() request: FastifyRequest): Promise<CourseDetail> {
    return this.learn.course(request.auth ?? null, slug);
  }

  @RequirePermission("user:read")
  @Post("learn/courses/:id/enroll")
  @HttpCode(204)
  async enroll(@Param("id") courseId: string, @Req() request: FastifyRequest): Promise<void> {
    await this.learn.enroll(request.auth!, courseId);
  }

  @RequirePermission("post:create")
  @Post("learn/courses/:id/reviews")
  @HttpCode(204)
  async review(
    @Param("id") courseId: string,
    @Body(new ZodValidationPipe(ReviewCourseSchema)) input: ReviewCourse,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    await this.learn.review(request.auth!, courseId, input);
  }

  @Public()
  @Get("learn/lessons/:id")
  lesson(@Param("id") lessonId: string, @Req() request: FastifyRequest): Promise<LessonView> {
    return this.learn.lesson(request.auth ?? null, lessonId);
  }

  @RequirePermission("user:read")
  @Post("learn/lessons/:id/complete")
  @HttpCode(204)
  async complete(@Param("id") lessonId: string, @Req() request: FastifyRequest): Promise<void> {
    await this.learn.completeLesson(request.auth!, lessonId);
  }

  @RequirePermission("user:read")
  @Post("learn/quizzes/:id/attempts")
  @HttpCode(200)
  attempt(
    @Param("id") questionId: string,
    @Body(new ZodValidationPipe(QuizAttemptSchema)) input: QuizAttemptInput,
    @Req() request: FastifyRequest,
  ): Promise<QuizResult> {
    return this.learn.attemptQuiz(request.auth!, questionId, input.choice);
  }

  @RequirePermission("user:read")
  @Get("learn/decks")
  decks(@Req() request: FastifyRequest): Promise<Deck[]> {
    return this.learn.decks(request.auth!);
  }

  @RequirePermission("post:create")
  @Post("learn/decks")
  @HttpCode(200)
  createDeck(
    @Body(new ZodValidationPipe(CreateDeckSchema)) input: CreateDeck,
    @Req() request: FastifyRequest,
  ): Promise<Deck> {
    return this.learn.createDeck(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Post("learn/cards")
  @HttpCode(204)
  async addCard(
    @Body(new ZodValidationPipe(AddCardSchema)) input: AddCard,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    await this.learn.addCard(request.auth!, input);
  }

  @RequirePermission("user:read")
  @Get("learn/reviews/due")
  due(@Req() request: FastifyRequest): Promise<DueCard[]> {
    return this.learn.dueCards(request.auth!);
  }

  @RequirePermission("user:read")
  @Post("learn/cards/:id/review")
  @HttpCode(200)
  reviewCard(
    @Param("id") cardId: string,
    @Body(new ZodValidationPipe(ReviewCardSchema)) input: ReviewCard,
    @Req() request: FastifyRequest,
  ): Promise<DueCard | null> {
    return this.learn.reviewCard(request.auth!, cardId, input.grade);
  }

  @Public()
  @Get("student/universities")
  universities(@Query("q") query = ""): Promise<UniversityList> {
    return this.learn.universities(query);
  }

  @RequirePermission("user:update")
  @Put("me/education")
  @HttpCode(204)
  async education(
    @Body(new ZodValidationPipe(EducationInputSchema)) input: EducationInput,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    await this.learn.setEducation(request.auth!, input);
  }
}
