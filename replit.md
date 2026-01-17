# Mubdea Tahsili Testing Platform

## Overview

An Arabic-language educational testing platform for Saudi Arabia's Tahsili (achievement) exams. The platform covers scientific track subjects including Mathematics, Physics, Chemistry, and Biology. It provides test building, question bank management, skills catalog browsing, and analytics for student performance tracking.

The application uses a dual architecture: a modern React frontend (in development) and a standalone vanilla HTML/CSS/JS version in the public folder that serves as the current working implementation.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **React Application** (`client/`): Built with Vite, React 18, TypeScript, and TailwindCSS
  - Uses shadcn/ui component library with Radix UI primitives
  - Wouter for client-side routing
  - TanStack Query for server state management
  - Path aliases: `@/` for client/src, `@shared/` for shared folder

- **Static Application** (`public/`): Vanilla HTML/CSS/JS implementation
  - Self-contained single-page application
  - RTL (right-to-left) Arabic interface
  - Loads data from JSON files in `public/data/`
  - Uses localStorage for persistence

### Backend Architecture
- **Express 5** server with TypeScript
- RESTful API structure (routes prefixed with `/api`)
- Storage abstraction layer (`IStorage` interface) with in-memory implementation
- Vite dev server integration for development HMR

### Data Layer
- **Drizzle ORM** with PostgreSQL dialect
- Schema defined in `shared/schema.ts`
- Migrations output to `./migrations`
- Uses `drizzle-zod` for schema validation
- Current schema: basic users table with id, username, password

### Static Data Files
- `public/data/seed_questions.json`: Question bank with skill mappings
- `public/data/skills_catalog_tahsili_unified.json`: Hierarchical skills catalog organized by subject and domain

### Build System
- Development: `tsx` for TypeScript execution
- Production build: esbuild for server bundling, Vite for client
- Selective dependency bundling for optimized cold starts

## External Dependencies

### Database
- PostgreSQL (via DATABASE_URL environment variable)
- `connect-pg-simple` for session storage
- `pg` driver for database connections

### UI Framework
- TailwindCSS with custom theme configuration
- shadcn/ui components (new-york style)
- Radix UI primitives for accessible components
- Tajawal font for Arabic text rendering

### State Management
- TanStack Query for API data fetching
- React Hook Form with Zod resolvers for forms

### Development Tools
- Replit-specific plugins: runtime error overlay, cartographer, dev banner
- TypeScript with strict mode
- Path mapping for clean imports