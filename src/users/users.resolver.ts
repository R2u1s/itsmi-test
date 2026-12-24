import { Args, Query, Resolver } from '@nestjs/graphql';
import { User } from './entities/user.entity.js';
import { UsersService } from './users.service.js';

@Resolver(() => User)
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => User, { nullable: true })
  user(@Args('name') name: string): Promise<User | null> {
    return this.usersService.getUser(name);
  }
}
