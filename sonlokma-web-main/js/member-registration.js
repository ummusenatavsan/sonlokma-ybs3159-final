export const membershipTermsVersion = '2026-12-11';

const businessMembershipLabels = new Map([
  ['pending', 'Kayıtlı'], ['approved', 'Aktif Üye'],
  ['rejected', 'Etkin Değil'], ['suspended', 'Askıya Alındı'], ['restricted', 'Güvenlik Nedeniyle Kısıtlı'],
]);

export function businessMembershipLabel(status) {
  return businessMembershipLabels.get(status);
}

export async function completeMemberProfile(client, profile) {
  const student = profile.role === 'student';
  const { data, error } = await client.rpc('complete_account_registration', {
    account_type: profile.role,
    full_name: profile.name,
    accepted_terms_version: membershipTermsVersion,
    institution: student ? profile.institution : null,
    business_name: student ? null : profile.businessName,
    business_category: student ? null : profile.category,
  });
  if (error) throw error;
  return data;
}
