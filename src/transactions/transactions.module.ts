import { Module } from '@nestjs/common';
import { TransactionsService } from './transactions.service.js';
import { TransactionsResolver } from './transactions.resolver.js';

@Module({
  providers: [TransactionsResolver, TransactionsService],
})
export class TransactionsModule {}
