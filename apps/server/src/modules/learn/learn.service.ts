import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  AddCard,
  CourseDetail,
  CourseList,
  CourseSummary,
  CreateDeck,
  Deck,
  DueCard,
  EducationInput,
  LessonView,
  QuizResult,
  ReviewCourse,
  UniversityList,
  UniversityView,
} from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import type { RequestAuth } from "../auth/auth.types.js";
import { sm2 } from "./sm2.js";

@Injectable()
export class LearnService {
  constructor(private readonly prisma: PrismaService) {}

  async courses(auth: RequestAuth | null): Promise<CourseList> {
    const courses = await this.prisma.course.findMany({
      where: { isPublished: true },
      include: {
        lessons: { select: { id: true } },
        reviews: { select: { rating: true } },
        enrollments: auth ? { where: { userId: auth.user.id }, select: { userId: true } } : false,
      },
      orderBy: [{ kind: "asc" }, { title: "asc" }],
    });
    return {
      items: courses.map((course) => this.toSummary(course, Boolean(course.enrollments?.length))),
    };
  }

  async course(auth: RequestAuth | null, slug: string): Promise<CourseDetail> {
    const course = await this.prisma.course.findUnique({
      where: { slug },
      include: {
        lessons: {
          orderBy: { position: "asc" },
          include: {
            quiz: { select: { id: true } },
            progress: auth ? { where: { userId: auth.user.id } } : false,
          },
        },
        reviews: { select: { rating: true, userId: true } },
        enrollments: auth ? { where: { userId: auth.user.id }, select: { userId: true } } : false,
      },
    });
    if (!course || !course.isPublished)
      throw new NotFoundException({ code: "learn.course_not_found" });
    const completed = course.lessons.filter((lesson) => (lesson.progress?.length ?? 0) > 0).length;
    return {
      course: this.toSummary(course, Boolean(course.enrollments?.length)),
      lessons: course.lessons.map((lesson) => ({
        id: lesson.id,
        slug: lesson.slug,
        title: lesson.title,
        position: lesson.position,
        quizCount: lesson.quiz.length,
        completed: (lesson.progress?.length ?? 0) > 0,
      })),
      myRating: auth
        ? (course.reviews.find((review) => review.userId === auth.user.id)?.rating ?? null)
        : null,
      progressPercent: course.lessons.length
        ? Math.round((completed / course.lessons.length) * 100)
        : 0,
    };
  }

  async enroll(auth: RequestAuth, courseId: string): Promise<void> {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course || !course.isPublished)
      throw new NotFoundException({ code: "learn.course_not_found" });
    await this.prisma.courseEnrollment.upsert({
      where: { courseId_userId: { courseId, userId: auth.user.id } },
      create: { courseId, userId: auth.user.id },
      update: {},
    });
  }

  async review(auth: RequestAuth, courseId: string, input: ReviewCourse): Promise<void> {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException({ code: "learn.course_not_found" });
    await this.prisma.courseReview.upsert({
      where: { courseId_userId: { courseId, userId: auth.user.id } },
      create: {
        id: uuidv7(),
        courseId,
        userId: auth.user.id,
        rating: input.rating,
        body: input.body,
      },
      update: { rating: input.rating, body: input.body },
    });
  }

  async lesson(auth: RequestAuth | null, lessonId: string): Promise<LessonView> {
    const lesson = await this.prisma.courseLesson.findUnique({
      where: { id: lessonId },
      include: {
        course: { select: { slug: true, isPublished: true } },
        quiz: { orderBy: { position: "asc" } },
        progress: auth ? { where: { userId: auth.user.id } } : false,
      },
    });
    if (!lesson || !lesson.course.isPublished)
      throw new NotFoundException({ code: "learn.lesson_not_found" });
    return {
      id: lesson.id,
      courseSlug: lesson.course.slug,
      title: lesson.title,
      bodyHtml: lesson.bodyHtml,
      position: lesson.position,
      completed: (lesson.progress?.length ?? 0) > 0,
      quiz: lesson.quiz.map((question) => ({
        id: question.id,
        kind: question.kind,
        prompt: question.prompt,
        options: question.options as string[],
      })),
    };
  }

  async completeLesson(auth: RequestAuth, lessonId: string): Promise<void> {
    const lesson = await this.prisma.courseLesson.findUnique({ where: { id: lessonId } });
    if (!lesson) throw new NotFoundException({ code: "learn.lesson_not_found" });
    await this.prisma.lessonProgress.upsert({
      where: { lessonId_userId: { lessonId, userId: auth.user.id } },
      create: { lessonId, userId: auth.user.id },
      update: {},
    });
  }

  async attemptQuiz(auth: RequestAuth, questionId: string, choice: number): Promise<QuizResult> {
    const question = await this.prisma.quizQuestion.findUnique({ where: { id: questionId } });
    if (!question) throw new NotFoundException({ code: "learn.quiz_not_found" });
    const options = question.options as string[];
    if (choice < 0 || choice >= options.length) {
      throw new BadRequestException({ code: "learn.invalid_choice" });
    }
    const correct = choice === question.correctIndex;
    await this.prisma.quizAttempt.create({
      data: { id: uuidv7(), questionId, userId: auth.user.id, choice, correct },
    });
    return {
      correct,
      correctIndex: question.correctIndex,
      explanation: question.explanation,
    };
  }

  async decks(auth: RequestAuth): Promise<Deck[]> {
    const decks = await this.prisma.flashcardDeck.findMany({
      where: { OR: [{ ownerId: auth.user.id }, { isPublic: true }] },
      include: { cards: { select: { dueAt: true } } },
      orderBy: { createdAt: "desc" },
    });
    return decks.map((deck) =>
      this.toDeck(deck, deck.cards.filter((card) => card.dueAt <= new Date()).length),
    );
  }

  async createDeck(auth: RequestAuth, input: CreateDeck): Promise<Deck> {
    const deck = await this.prisma.flashcardDeck.create({
      data: { id: uuidv7(), ownerId: auth.user.id, title: input.title, isPublic: input.isPublic },
      include: { cards: { select: { dueAt: true } } },
    });
    return this.toDeck(deck, 0);
  }

  async addCard(auth: RequestAuth, input: AddCard): Promise<void> {
    const deck = await this.prisma.flashcardDeck.findUnique({ where: { id: input.deckId } });
    if (!deck || deck.ownerId !== auth.user.id) {
      throw new ForbiddenException({ code: "learn.deck_forbidden" });
    }
    await this.prisma.flashcard.create({
      data: { id: uuidv7(), deckId: input.deckId, front: input.front, back: input.back },
    });
  }

  async dueCards(auth: RequestAuth, limit = 20): Promise<DueCard[]> {
    const cards = await this.prisma.flashcard.findMany({
      where: {
        dueAt: { lte: new Date() },
        deck: { OR: [{ ownerId: auth.user.id }, { isPublic: true }] },
      },
      include: { deck: { select: { title: true } } },
      orderBy: { dueAt: "asc" },
      take: limit,
    });
    return cards.map((card) => ({
      id: card.id,
      deckId: card.deckId,
      deckTitle: card.deck.title,
      front: card.front,
      back: card.back,
      dueAt: card.dueAt.toISOString(),
    }));
  }

  async reviewCard(auth: RequestAuth, cardId: string, grade: number): Promise<DueCard | null> {
    const card = await this.prisma.flashcard.findUnique({
      where: { id: cardId },
      include: { deck: true },
    });
    if (!card || (card.deck.ownerId !== auth.user.id && !card.deck.isPublic)) {
      throw new NotFoundException({ code: "learn.card_not_found" });
    }
    const next = sm2(
      { ease: card.ease, interval: card.interval, repetitions: card.repetitions },
      grade,
    );
    const dueAt = new Date(Date.now() + next.dueInDays * 24 * 60 * 60 * 1_000);
    await this.prisma.$transaction([
      this.prisma.flashcard.update({
        where: { id: card.id },
        data: { ease: next.ease, interval: next.interval, repetitions: next.repetitions, dueAt },
      }),
      this.prisma.flashcardReview.create({
        data: {
          id: uuidv7(),
          cardId: card.id,
          userId: auth.user.id,
          grade,
          interval: next.interval,
          ease: next.ease,
        },
      }),
    ]);
    return {
      id: card.id,
      deckId: card.deckId,
      deckTitle: card.deck.title,
      front: card.front,
      back: card.back,
      dueAt: dueAt.toISOString(),
    };
  }

  async universities(query: string): Promise<UniversityList> {
    const rows = await this.prisma.university.findMany({
      where: query ? { name: { contains: query, mode: "insensitive" } } : {},
      include: { _count: { select: { education: true } } },
      orderBy: { name: "asc" },
      take: 100,
    });
    return {
      items: rows.map((row) => this.toUniversity(row, row._count.education)),
    };
  }

  async setEducation(auth: RequestAuth, input: EducationInput): Promise<void> {
    const university = await this.prisma.university.findUnique({
      where: { id: input.universityId },
    });
    if (!university) throw new NotFoundException({ code: "learn.university_not_found" });
    await this.prisma.educationProfile.upsert({
      where: { userId: auth.user.id },
      create: {
        userId: auth.user.id,
        universityId: input.universityId,
        department: input.department,
        startYear: input.startYear,
        isPublic: input.isPublic,
      },
      update: {
        universityId: input.universityId,
        department: input.department,
        startYear: input.startYear,
        isPublic: input.isPublic,
      },
    });
  }

  private toUniversity(
    row: { id: string; name: string; slug: string; city: string | null; threshold: number },
    memberCount: number,
  ): UniversityView {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      city: row.city,
      memberCount,
      threshold: row.threshold,
      boardVisible: memberCount >= row.threshold,
    };
  }

  private toSummary(
    course: {
      id: string;
      slug: string;
      title: string;
      description: string;
      kind: string;
      provider: string | null;
      externalUrl: string | null;
      language: string;
      level: string;
      topics: string[];
      estimatedHours: number | null;
      linkStatus: string;
      lessons: Array<{ id: string }>;
      reviews: Array<{ rating: number }>;
    },
    enrolled: boolean,
  ): CourseSummary {
    const rating =
      course.reviews.length > 0
        ? Math.round(
            (course.reviews.reduce((sum, review) => sum + review.rating, 0) /
              course.reviews.length) *
              10,
          ) / 10
        : 0;
    return {
      id: course.id,
      slug: course.slug,
      title: course.title,
      description: course.description,
      kind: course.kind as CourseSummary["kind"],
      provider: course.provider,
      externalUrl: course.externalUrl,
      language: course.language,
      level: course.level as CourseSummary["level"],
      topics: course.topics,
      estimatedHours: course.estimatedHours,
      lessonCount: course.lessons.length,
      rating,
      reviewCount: course.reviews.length,
      enrolled,
      linkStatus: course.linkStatus as CourseSummary["linkStatus"],
    };
  }

  private toDeck(
    deck: { id: string; title: string; isPublic: boolean; cards: Array<{ dueAt: Date }> },
    dueCount: number,
  ): Deck {
    return {
      id: deck.id,
      title: deck.title,
      isPublic: deck.isPublic,
      cardCount: deck.cards.length,
      dueCount,
    };
  }
}
