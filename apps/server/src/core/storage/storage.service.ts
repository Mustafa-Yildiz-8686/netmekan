import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { AppConfigService } from "../config/app-config.service.js";

export interface StoredObject {
  body: Buffer;
  contentType: string | undefined;
  contentLength: number | undefined;
}

/**
 * Thin wrapper over the S3 API. Development uses SeaweedFS; production can use
 * any S3-compatible bucket without changing callers. Buckets are created on
 * first use in development so a fresh `docker compose up` works with no manual
 * setup. Media bytes are streamed through the API for now; Phase 8 puts Caddy
 * in front of the public bucket.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client;
  private readonly publicBucket: string;
  private readonly privateBucket: string;
  private ready = false;

  constructor(private readonly config: AppConfigService) {
    const env = config.env;
    this.publicBucket = env.S3_BUCKET_PUBLIC ?? "netmekan-public";
    this.privateBucket = env.S3_BUCKET_PRIVATE ?? "netmekan-private";
    this.client = new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY ?? "netmekan",
        secretAccessKey: env.S3_SECRET_KEY ?? "netmekan-secret",
      },
    });
  }

  async onModuleInit(): Promise<void> {
    if (!this.config.env.S3_ENDPOINT) return;
    await this.ensureBuckets();
  }

  async ensureBuckets(): Promise<void> {
    if (this.ready) return;
    for (const bucket of [this.publicBucket, this.privateBucket]) {
      try {
        await this.client.send(new HeadBucketCommand({ Bucket: bucket }));
      } catch {
        try {
          await this.client.send(new CreateBucketCommand({ Bucket: bucket }));
          this.logger.log(`Created bucket ${bucket}`);
        } catch (error: unknown) {
          // Another process may have created it between Head and Create.
          this.logger.warn(
            `Could not create bucket ${bucket}: ${
              error instanceof Error ? error.message : "unknown"
            }`,
          );
        }
      }
    }
    this.ready = true;
  }

  async presignPut(input: {
    bucket: "public" | "private";
    key: string;
    contentType: string;
    contentLength: number;
    expiresInSeconds?: number;
  }): Promise<string> {
    await this.ensureBuckets();
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket(input.bucket),
        Key: input.key,
        ContentType: input.contentType,
        ContentLength: input.contentLength,
      }),
      { expiresIn: input.expiresInSeconds ?? 300, signableHeaders: new Set(["content-type"]) },
    );
  }

  async putObject(input: {
    bucket: "public" | "private";
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<void> {
    await this.ensureBuckets();
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket(input.bucket),
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
  }

  async getObject(bucket: "public" | "private", key: string): Promise<StoredObject> {
    await this.ensureBuckets();
    const response = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket(bucket), Key: key }),
    );
    const bytes = await response.Body?.transformToByteArray();
    if (!bytes) throw new Error("Object has no body");
    return {
      body: Buffer.from(bytes),
      contentType: response.ContentType,
      contentLength: response.ContentLength,
    };
  }

  async headObject(
    bucket: "public" | "private",
    key: string,
  ): Promise<{ contentType?: string; contentLength?: number } | null> {
    await this.ensureBuckets();
    try {
      const response = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket(bucket), Key: key }),
      );
      return { contentType: response.ContentType, contentLength: response.ContentLength };
    } catch {
      return null;
    }
  }

  async deleteObject(bucket: "public" | "private", key: string): Promise<void> {
    await this.ensureBuckets();
    try {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket(bucket), Key: key }));
    } catch {
      // Deleting an already-deleted object is not an error for cleanup.
    }
  }

  private bucket(kind: "public" | "private"): string {
    return kind === "public" ? this.publicBucket : this.privateBucket;
  }
}
