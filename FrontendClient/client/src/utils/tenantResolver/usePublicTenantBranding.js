
import { useEffect, useMemo, useState } from 'react';
import api from '../../api/axios';
import { getTenantSlug } from '../globalAuth';
import {
  resolveTenantLogoSrc,
  firstNonEmptyString,
} from './tenantBranding';

/**
 * Resolve which tenant slug this public page is for. Slug-less aliases fall
 * back to the session tenant when one is available.
 */
export const resolveSlugForPortal = (urlSlug) =>
  firstNonEmptyString(urlSlug) || getTenantSlug() || '';

/**
 * @param {string} [urlSlug] - the `:slug` route param, when the URL carries one
 * @returns {{ slug: string, logoUrl: string, name: string, branchName: string,
 *            location: string, country: string, phone: string, email: string,
 *            loading: boolean }}
 */
export const usePublicTenantBranding = (urlSlug) => {
  const slug = resolveSlugForPortal(urlSlug);

  const [remote, setRemote] = useState(null);
  const [loading, setLoading] = useState(!!slug);

  useEffect(() => {
    if (!slug) {
      setRemote(null);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    // Send the slug explicitly: the shared axios interceptor can only add
    // `x-tenant-slug` from localStorage, which is empty for an anonymous family
    // member, and the gateway's pre-auth pass needs the client's slug.
    api
      .get(`/tenant/${slug}/settings`, { headers: { 'x-tenant-slug': slug } })
      .then((res) => {
        if (cancelled) return;
        setRemote(res?.data?.data ?? null);
      })
      .catch((err) => {
        // A missing/renamed tenant must not break the document — the pages
        // simply fall back to their monogram/placeholder crest.
        console.warn('[public-tenant-branding] tenant settings fetch failed:', err?.message);
        if (!cancelled) setRemote(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [slug]);

  // Derived from `remote` (memoised so the object identity is stable across
  // renders and does not re-trigger the logo <img> load in the pages).
  return useMemo(() => {
    const t = remote || {};
    const branch = t.branch || t.branches?.[0] || {};
    const name = firstNonEmptyString(t.tenantName, t.name);
    const branchName = firstNonEmptyString(
      t.branchName,
      t.branch_name,
      t.displayBranch,
      branch.branch_name,
      branch.name,
    );

    // Same alias order SettingsPage reads: logoUrl → logo_url → logo.
    // resolveTenantLogoSrc applies the identical URL normalisation.
    const logoUrl = resolveTenantLogoSrc(
      firstNonEmptyString(t.logoUrl, t.logo_url, t.logo)
    );

    return {
      slug,
      logoUrl,
      name,
      branchName: branchName !== name ? branchName : '',
      location: firstNonEmptyString(
        t.location,
        t.address,
        branch.branch_location,
        branch.location,
      ),
      country: firstNonEmptyString(t.country),
      phone: firstNonEmptyString(t.phone, branch.branch_phone, branch.phone),
      email: firstNonEmptyString(t.email, branch.branch_email, branch.email),
      loading,
    };
  }, [remote, slug, loading]);
};

export default usePublicTenantBranding;