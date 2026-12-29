import { z } from 'zod';

export const signupSchema = z.object({
  fullName: z.string().trim().min(3, "Full name must be at least 3 characters").max(50, "Full name must be 50 characters or fewer").refine((val) => /[\p{L}]/u.test(val), "Full name must contain letters"),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(64, "Password must be 64 characters or fewer").regex(/[A-Z]/, "Password must contain a capital letter").regex(/\d/, "Password must contain a number"),
  dob: z.string().date().refine((val) => {
    const birthDate = new Date(`${val}T00:00:00.000Z`);
    const minimumBirthDate = new Date();
    minimumBirthDate.setUTCFullYear(minimumBirthDate.getUTCFullYear() - 13);
    return birthDate <= minimumBirthDate;
  }, "You must be at least 13 years old"),
  city: z.string().trim().min(2, "City must be at least 2 characters").max(100, "City must be 100 characters or fewer"),
  termsAccepted: z.boolean().refine((val) => val === true, "You must accept the terms")
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required")
});
