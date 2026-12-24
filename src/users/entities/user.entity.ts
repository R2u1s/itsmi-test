import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class Transaction {
  @Field(() => Int)
  id!: number;

  @Field(() => Float)
  amount!: number;

  @Field()
  createdAt!: Date;
}

@ObjectType()
export class Account {
  @Field(() => Int)
  id!: number;

  @Field()
  currency!: string;

  @Field(() => Float)
  balance!: number;

  @Field(() => Float)
  available!: number;

  @Field(() => [Transaction])
  transactions!: Transaction[];
}

@ObjectType()
export class MonthlyStats {
  @Field()
  month!: string;

  @Field()
  currency!: string;

  @Field(() => Float)
  income!: number;

  @Field(() => Float)
  expense!: number;

  @Field(() => Int)
  count!: number;
}

@ObjectType()
export class User {
  @Field()
  name!: string;

  @Field(() => [Account])
  accounts!: Account[];

  @Field(() => [MonthlyStats])
  monthlyStats!: MonthlyStats[];
}
