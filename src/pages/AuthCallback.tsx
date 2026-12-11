import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { restoreSession } from '@/services/api';

/**
 * Landing page after Google/GitHub sign-in. The backend sets the httpOnly refresh cookie
 * and redirects here without any token in the URL; we exchange the cookie for an access token.
 */
const AuthCallback: React.FC = () => {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    restoreSession(true).then((ok) => {
      if (ok) window.location.replace('/');
      else setFailed(true);
    });
  }, []);

  if (failed) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ marginBottom: 12 }}>Sign-in could not be completed. Please try again.</p>
          <button onClick={() => navigate('/login')} style={{ textDecoration: 'underline' }}>Back to login</button>
        </div>
      </div>
    );
  }
  return <div style={{ minHeight: '100vh' }} aria-busy="true" />;
};

export default AuthCallback;
