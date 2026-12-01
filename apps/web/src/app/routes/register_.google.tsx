import { createFileRoute } from '@tanstack/react-router';
import { GoogleRegisterPage } from '@src/features/account/presentation/GoogleRegisterPage';

export const Route = createFileRoute('/register_/google')({
  component: GoogleRegisterPage,
});
