import type { PlanCode } from './user.types.js';

/** One demo person. Dates are "days before the seed runs", so the data always looks recent. */
export interface DemoUser {
  name: string;
  role: 'tutor' | 'student';
  plan: PlanCode;
  joinedDaysAgo: number;
  lastLoginDaysAgo: number | null; // null = never logged in
  unverified?: true;
  blocked?: { reason: string; daysAgo: number };
}

/**
 * The shared password of every demo account. Printed by `npm run seed:demo`.
 * It is not a secret: these accounts exist only in development databases.
 */
export const DEMO_PASSWORD = 'Demo#Boardly2026';

// firstname.lastname@example.com (example.com is reserved for examples, so no real inbox gets mail)
export function demoEmail(name: string): string {
  return `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`;
}

// A fixed list, not random data, so every demo and every test sees the same people.
// 15 tutors and 25 students; 4 unverified (they never logged in); 3 blocked.
export const DEMO_USERS: DemoUser[] = [
  // Tutors
  { name: 'Priya Sharma', role: 'tutor', plan: 'pro', joinedDaysAgo: 88, lastLoginDaysAgo: 0 },
  { name: 'Rahul Verma', role: 'tutor', plan: 'pro', joinedDaysAgo: 85, lastLoginDaysAgo: 1 },
  { name: 'Ananya Iyer', role: 'tutor', plan: 'free', joinedDaysAgo: 80, lastLoginDaysAgo: 3 },
  { name: 'Vikram Reddy', role: 'tutor', plan: 'pro', joinedDaysAgo: 76, lastLoginDaysAgo: 2 },
  { name: 'Kavya Nair', role: 'tutor', plan: 'free', joinedDaysAgo: 71, lastLoginDaysAgo: 12 },
  { name: 'Arjun Mehta', role: 'tutor', plan: 'free', joinedDaysAgo: 66, lastLoginDaysAgo: 5 },
  { name: 'Sneha Kulkarni', role: 'tutor', plan: 'pro', joinedDaysAgo: 60, lastLoginDaysAgo: 0 },
  {
    name: 'Rohan Das',
    role: 'tutor',
    plan: 'free',
    joinedDaysAgo: 54,
    lastLoginDaysAgo: 20,
    blocked: { reason: 'Shared contact details to move lessons off Boardly', daysAgo: 18 },
  },
  { name: 'Meera Pillai', role: 'tutor', plan: 'free', joinedDaysAgo: 47, lastLoginDaysAgo: 7 },
  { name: 'Aditya Joshi', role: 'tutor', plan: 'free', joinedDaysAgo: 41, lastLoginDaysAgo: 9 },
  { name: 'Nikhil Bose', role: 'tutor', plan: 'free', joinedDaysAgo: 33, lastLoginDaysAgo: 4 },
  { name: 'Divya Menon', role: 'tutor', plan: 'pro', joinedDaysAgo: 26, lastLoginDaysAgo: 1 },
  {
    name: 'Siddharth Rao',
    role: 'tutor',
    plan: 'free',
    joinedDaysAgo: 19,
    lastLoginDaysAgo: null,
    unverified: true,
  },
  { name: 'Pooja Banerjee', role: 'tutor', plan: 'free', joinedDaysAgo: 12, lastLoginDaysAgo: 2 },
  {
    name: 'Karthik Subramanian',
    role: 'tutor',
    plan: 'free',
    joinedDaysAgo: 6,
    lastLoginDaysAgo: 5,
  },

  // Students
  { name: 'Aarav Gupta', role: 'student', plan: 'pro', joinedDaysAgo: 89, lastLoginDaysAgo: 1 },
  { name: 'Ishita Singh', role: 'student', plan: 'free', joinedDaysAgo: 87, lastLoginDaysAgo: 0 },
  { name: 'Vihaan Patel', role: 'student', plan: 'free', joinedDaysAgo: 84, lastLoginDaysAgo: 15 },
  {
    name: 'Diya Chatterjee',
    role: 'student',
    plan: 'free',
    joinedDaysAgo: 82,
    lastLoginDaysAgo: 2,
  },
  {
    name: 'Kabir Malhotra',
    role: 'student',
    plan: 'free',
    joinedDaysAgo: 79,
    lastLoginDaysAgo: 30,
    blocked: { reason: 'Repeated abusive messages to a tutor', daysAgo: 28 },
  },
  { name: 'Saanvi Desai', role: 'student', plan: 'free', joinedDaysAgo: 77, lastLoginDaysAgo: 4 },
  { name: 'Reyansh Kapoor', role: 'student', plan: 'free', joinedDaysAgo: 73, lastLoginDaysAgo: 6 },
  { name: 'Anika Bhatt', role: 'student', plan: 'free', joinedDaysAgo: 70, lastLoginDaysAgo: 1 },
  { name: 'Aditi Mishra', role: 'student', plan: 'pro', joinedDaysAgo: 68, lastLoginDaysAgo: 0 },
  { name: 'Krishna Yadav', role: 'student', plan: 'free', joinedDaysAgo: 64, lastLoginDaysAgo: 11 },
  { name: 'Myra Saxena', role: 'student', plan: 'free', joinedDaysAgo: 61, lastLoginDaysAgo: 3 },
  {
    name: 'Ayaan Khan',
    role: 'student',
    plan: 'free',
    joinedDaysAgo: 58,
    lastLoginDaysAgo: null,
    unverified: true,
  },
  { name: 'Tara Krishnan', role: 'student', plan: 'free', joinedDaysAgo: 55, lastLoginDaysAgo: 8 },
  { name: 'Dhruv Agarwal', role: 'student', plan: 'free', joinedDaysAgo: 51, lastLoginDaysAgo: 2 },
  {
    name: 'Riya Pandey',
    role: 'student',
    plan: 'free',
    joinedDaysAgo: 48,
    lastLoginDaysAgo: 25,
    blocked: { reason: 'Several card payments reported as fraud', daysAgo: 22 },
  },
  { name: 'Arnav Thakur', role: 'student', plan: 'free', joinedDaysAgo: 44, lastLoginDaysAgo: 5 },
  { name: 'Navya Hegde', role: 'student', plan: 'free', joinedDaysAgo: 40, lastLoginDaysAgo: 1 },
  { name: 'Yash Chauhan', role: 'student', plan: 'free', joinedDaysAgo: 37, lastLoginDaysAgo: 14 },
  { name: 'Zara Siddiqui', role: 'student', plan: 'free', joinedDaysAgo: 34, lastLoginDaysAgo: 0 },
  {
    name: 'Ishaan Bhatia',
    role: 'student',
    plan: 'free',
    joinedDaysAgo: 30,
    lastLoginDaysAgo: null,
    unverified: true,
  },
  { name: 'Anvi Jain', role: 'student', plan: 'free', joinedDaysAgo: 27, lastLoginDaysAgo: 3 },
  { name: 'Aryan Shetty', role: 'student', plan: 'free', joinedDaysAgo: 22, lastLoginDaysAgo: 2 },
  {
    name: 'Kiara Mukherjee',
    role: 'student',
    plan: 'free',
    joinedDaysAgo: 17,
    lastLoginDaysAgo: 0,
  },
  { name: 'Om Tiwari', role: 'student', plan: 'free', joinedDaysAgo: 9, lastLoginDaysAgo: 1 },
  {
    name: 'Sara Fernandes',
    role: 'student',
    plan: 'free',
    joinedDaysAgo: 3,
    lastLoginDaysAgo: null,
    unverified: true,
  },
];
