import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { AuthModule } from './auth/auth.module'
import { BusinessProfileModule } from './business-profile/business-profile.module'
import { CategoriesModule } from './categories/categories.module'
import { HealthController } from './health.controller'
import { PrismaModule } from './prisma/prisma.module'
import { ProductsModule } from './products/products.module'
import { SuppliersModule } from './suppliers/suppliers.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    BusinessProfileModule,
    CategoriesModule,
    ProductsModule,
    SuppliersModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
