import { z } from 'zod';

export const signupSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").regex(/^(?=.*[A-Za-z])(?=.*\d)/, "Password must contain at least one letter and one number"),
  dob: z.string().date().refine((val) => {
    const birthDate = new Date(`${val}T00:00:00.000Z`);
    const minimumBirthDate = new Date();
    minimumBirthDate.setUTCFullYear(minimumBirthDate.getUTCFullYear() - 13);
    return birthDate <= minimumBirthDate;
  }, "You must be at least 13 years old"),
  city: z.string().min(1, "City is required"),
  termsAccepted: z.boolean().refine((val) => val === true, "You must accept the terms")
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required")
});
