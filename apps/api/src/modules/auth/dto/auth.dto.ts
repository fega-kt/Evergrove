import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2, { message: 'Tên nông dân phải có ít nhất 2 ký tự.' })
  @MaxLength(24, { message: 'Tên nông dân tối đa 24 ký tự.' })
  username: string;

  @IsEmail({}, { message: 'Email không đúng định dạng.' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự.' })
  @MaxLength(64)
  password: string;
}

export class LoginDto {
  @IsEmail({}, { message: 'Email không đúng định dạng.' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự.' })
  @MaxLength(64)
  password: string;
}

export class LinkAccountDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Tên nông dân phải có ít nhất 2 ký tự.' })
  @MaxLength(24, { message: 'Tên nông dân tối đa 24 ký tự.' })
  username?: string;

  @IsEmail({}, { message: 'Email không đúng định dạng.' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự.' })
  @MaxLength(64)
  password: string;
}
