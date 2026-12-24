import { Args, Float, Int, Mutation, Resolver } from '@nestjs/graphql';
import { Transaction } from '../users/entities/user.entity.js';
import { TransactionsService } from './transactions.service.js';

@Resolver(() => Transaction)
export class TransactionsResolver {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Mutation(() => Transaction)
  deposit(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => Float }) amount: number,
  ): Promise<Transaction> {
    return this.transactionsService.deposit(accountId, amount);
  }

  @Mutation(() => Transaction)
  withdraw(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount', { type: () => Float }) amount: number,
  ): Promise<Transaction> {
    return this.transactionsService.withdraw(accountId, amount);
  }

  @Mutation(() => Transaction)
  transfer(
    @Args('fromAccountId', { type: () => Int }) fromAccountId: number,
    @Args('toAccountId', { type: () => Int }) toAccountId: number,
    @Args('amount', { type: () => Float }) amount: number,
  ): Promise<Transaction> {
    return this.transactionsService.transfer(
      fromAccountId,
      toAccountId,
      amount,
    );
  }
}
