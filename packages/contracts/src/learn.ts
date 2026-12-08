import { z } from "zod";

export const CourseLevelSchema = z.enum(["beginner", "intermediate", "advanced"]);
export type CourseLevel = z.infer<typeof CourseLevelSchema>;

export const CourseLessonSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  position: z.number().int(),
  quizCount: z.number().int(),
  completed: z.boolean(),
});
export type CourseLessonSummary = z.infer<typeof CourseLessonSummarySchema>;

export const CourseSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  kind: z.enum(["external", "internal"]),
  provider: z.string().nullable(),
  externalUrl: z.string().nullable(),
  language: z.string(),
  level: CourseLevelSchema,
  topics: z.array(z.string()),
  estimatedHours: z.number().int().nullable(),
  lessonCount: z.number().int(),
  rating: z.number(),
  reviewCount: z.number().int(),
  enrolled: z.boolean(),
  linkStatus: z.enum(["unknown", "ok", "dead"]),
});
export type CourseSummary = z.infer<typeof CourseSummarySchema>;

export const CourseListSchema = z.object({ items: z.array(CourseSummarySchema) });
export type CourseList = z.infer<typeof CourseListSchema>;

export const CourseDetailSchema = z.object({
  course: CourseSummarySchema,
  lessons: z.array(CourseLessonSummarySchema),
  myRating: z.number().int().nullable(),
  progressPercent: z.number().int(),
});
export type CourseDetail = z.infer<typeof CourseDetailSchema>;

export const LessonViewSchema = z.object({
  id: z.string(),
  courseSlug: z.string(),
  title: z.string(),
  bodyHtml: z.string(),
  position: z.number().int(),
  completed: z.boolean(),
  quiz: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(["single", "true_false"]),
      prompt: z.string(),
      options: z.array(z.string()),
    }),
  ),
});
export type LessonView = z.infer<typeof LessonViewSchema>;

export const QuizAttemptSchema = z.object({
  choice: z.number().int().min(0).max(20),
});
export type QuizAttemptInput = z.infer<typeof QuizAttemptSchema>;

export const QuizResultSchema = z.object({
  correct: z.boolean(),
  correctIndex: z.number().int(),
  explanation: z.string().nullable(),
});
export type QuizResult = z.infer<typeof QuizResultSchema>;

export const ReviewCourseSchema = z.object({
  rating: z.number().int().min(1).max(5),
  body: z.string().max(2_000).optional(),
});
export type ReviewCourse = z.infer<typeof ReviewCourseSchema>;

export const DeckSchema = z.object({
  id: z.string(),
  title: z.string(),
  isPublic: z.boolean(),
  cardCount: z.number().int(),
  dueCount: z.number().int(),
});
export type Deck = z.infer<typeof DeckSchema>;

export const CreateDeckSchema = z.object({
  title: z.string().min(2).max(80),
  isPublic: z.boolean().default(false),
});
export type CreateDeck = z.infer<typeof CreateDeckSchema>;

export const AddCardSchema = z.object({
  deckId: z.string(),
  front: z.string().min(1).max(1_000),
  back: z.string().min(1).max(2_000),
});
export type AddCard = z.infer<typeof AddCardSchema>;

export const DueCardSchema = z.object({
  id: z.string(),
  deckId: z.string(),
  deckTitle: z.string(),
  front: z.string(),
  back: z.string(),
  dueAt: z.iso.datetime(),
});
export type DueCard = z.infer<typeof DueCardSchema>;

export const ReviewCardSchema = z.object({
  grade: z.number().int().min(0).max(5),
});
export type ReviewCard = z.infer<typeof ReviewCardSchema>;

export const UniversityViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  city: z.string().nullable(),
  memberCount: z.number().int(),
  threshold: z.number().int(),
  boardVisible: z.boolean(),
});
export type UniversityView = z.infer<typeof UniversityViewSchema>;

export const UniversityListSchema = z.object({ items: z.array(UniversityViewSchema) });
export type UniversityList = z.infer<typeof UniversityListSchema>;

export const EducationInputSchema = z.object({
  universityId: z.string(),
  department: z.string().max(120).optional(),
  startYear: z.number().int().min(1950).max(2100).optional(),
  isPublic: z.boolean().default(true),
});
export type EducationInput = z.infer<typeof EducationInputSchema>;
