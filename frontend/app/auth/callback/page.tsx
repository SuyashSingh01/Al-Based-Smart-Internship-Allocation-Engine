'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { homePathFor } from '@/lib/auth/roles';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, LoadingBlock } from '@/components/ui/feedback';

/**
 * Landing page for Google / Meta sign-in. The backend redirects here
 * (FRONTEND_OAUTH_REDIRECT) with the token pair in the query string.
 */
function OAuthCallback() {
  const params = useSearchParams();
  const router = useRouter();
  const { completeOAuth } = useAuth();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!accessToken || !refreshToken) {
      setFailed(true);
      return;
    }
    void completeOAuth(accessToken, refreshToken).then((user) => {
      if (user) router.replace(homePathFor(user.role));
      else setFailed(true);
    });
  }, [params, completeOAuth, router]);

  if (failed) {
    return (
      <EmptyState
        title="Sign-in didn't complete"
        description="The sign-in provider didn't return a valid session. Please try again."
        action={<ButtonLink href="/login">Back to log in</ButtonLink>}
      />
    );
  }
  return <LoadingBlock label="Signing you in…" />;
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <OAuthCallback />
    </Suspense>
  );
}
