import { Module } from "@nestjs/common";
import { NewsController } from "./news.controller.js";
import { NewsFetcher } from "./news.fetcher.js";
import { NewsService } from "./news.service.js";

@Module({
  controllers: [NewsController],
  providers: [NewsService, NewsFetcher],
  exports: [NewsService],
})
export class NewsModule {}
