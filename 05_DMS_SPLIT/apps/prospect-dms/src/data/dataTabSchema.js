// Data tab layout. Source: DMS_X02 DATA_TAB_LAYOUT / DATA_TAB_FIELDS / DATA_TAB_TABLES, DMS_03 §11-§16.
// Section kinds: 'identity' | 'product' | 'contact' | 'email' | 'address' are core (special rendering);
// 'fields' renders a 3-column grid; 'table' renders repeating rows.
import { GENDERS, LANGUAGES, NATIONALITIES, BLOOD_GROUPS } from './masters'
import { SOCIAL, SOCIAL_FIELDS } from '@mh/core-ui/clients/social.js'

const t = (key, label, type = 'text', extra = {}) => ({ key, label, type, ...extra })
const bg = (key, label) => t(key, label, 'select', { options: BLOOD_GROUPS })
const dob = (key, label, age) => t(key, label, 'date', { notFuture: true, ...(age ? { note: (v, x) => x.age(v[key]) } : {}) })

export const IDENTITY_FIELDS = [
  t('first_name', 'First Name', 'text', { required: true, approval: true }),
  t('middle_name', 'Middle Name', 'text', { approval: true }),
  t('last_name', 'Last Name', 'text', { approval: true }),
  t('name_at_birth', 'Name at Birth'),
  dob('date_of_birth', 'Date of Birth'),
  t('time_of_birth', 'Time of Birth', 'time'),
  // Place of Birth removed; Relationship with Primary takes its place; Referred by is last (product owner, 23 Dec 2026)
  t('relationship', 'Relationship with Primary', 'relationship', { required: true }),
  t('gender', 'Gender', 'select', { options: GENDERS }),
  t('language', 'Language', 'select', { options: LANGUAGES }),
  t('nationality', 'Nationality', 'select', { options: NATIONALITIES }),
  bg('blood_group', 'Blood Group'),
  // the Client ID of the client who referred this person; saves at once (docs/SEARCH_TAGS_DATA.md)
  t('referred_by', 'Referred by', 'reference'),
]

// The sections as they were before 29 Dec 2026; DATA_SECTIONS below reorders them and replaces the changed ones.
const BASE = [
  { key: 'identity', label: 'Identity', kind: 'identity', open: true },
  { key: 'product', label: 'Product Interest', kind: 'product', open: true },
  { key: 'contact', label: 'Contact', kind: 'contact', open: true },
  { key: 'email', label: 'Email', kind: 'email', open: true },
  { key: 'address', label: 'Address', kind: 'address', open: true },
  { key: 'identity_docs', label: 'Identity Documents', kind: 'fields', open: true, // just below Address and open (product owner, 21 Nov 2026)
    fields: [
    t('pan', 'PAN', 'pan'), t('ration_card_no', 'Ration Card No.'), t('passport_no', 'Passport No.'),
    t('passport_valid_till', 'Passport Valid Till', 'date'), t('dl_no', "Driver's License No."),
    t('dl_valid_till', 'License Valid Till', 'date'), t('voter_id_no', "Voter's ID Card No."),
  ] },
  // Social and website links (docs/SEARCH_TAGS_DATA.md): after Identity Documents (23 Dec 2026), closed unless the
  // person has a link; each is cleaned to one URL on Save, without approval. For information only, never for messaging.
  { key: 'social', label: 'Social and website links', kind: 'fields', openIfAny: SOCIAL_FIELDS,
    fields: SOCIAL.map((s) => t(s.field, s.label, 'url', { platform: s.key, placeholder: s.placeholder })) },
  { key: 'medical', label: 'Medical & Donor Details', kind: 'fields', fields: [
    t('organ_donor', 'Organ Donor', 'check'),
    t('organ_donor_id', 'Organ Donor ID', 'text', { showIf: 'organ_donor', requiredIf: 'organ_donor' }),
    t('medical_ailments', 'Medical Ailments (if any)', 'textarea'),
    t('allergies', 'Allergies (if any)', 'textarea'),
  ] },
  { key: 'professional', label: 'Professional', kind: 'fields', fields: [t('designation', 'Designation'), t('industry', 'Industry')] },
  { key: 'spouse', label: 'Spouse', kind: 'fields', fields: [
    t('spouse_name', "Spouse's Name"), bg('spouse_blood_group', 'Spouse Blood Group'), dob('spouse_dob', 'Spouse DOB'), dob('wedding_anniversary', 'Wedding Anniversary'),
  ] },
  { key: 'parents', label: 'Parents', kind: 'fields', fields: [
    t('father_name', "Father's Name"), dob('father_dob', "Father's DOB"), bg('father_blood_group', "Father's Blood Group"),
    t('mother_name', "Mother's Name"), dob('mother_dob', "Mother's DOB"), bg('mother_blood_group', "Mother's Blood Group"),
  ] },
  { key: 'children', label: 'Children', kind: 'fields', fields: [
    t('child1_name', "First Child's Name"), dob('child1_dob', 'First Child DOB'), bg('child1_blood_group', 'First Child Blood Group'),
    t('child2_name', "Second Child's Name"), dob('child2_dob', 'Second Child DOB'), bg('child2_blood_group', 'Second Child Blood Group'),
  ] },
  { key: 'emergency', label: 'Emergency Contact', kind: 'fields', fields: [
    t('ec_name', 'Name'), t('ec_contact_no', 'Contact No.', 'number'), t('ec_work_name', 'At Work - Name'), t('ec_work_contact_no', 'At Work - Contact No.', 'number'),
    t('ec_school1_name', 'At School 1 - Name'), t('ec_school1_contact_no', 'At School 1 - Contact No.', 'number'),
    t('ec_school2_name', 'At School 2 - Name'), t('ec_school2_contact_no', 'At School 2 - Contact No.', 'number'),
  ] },
  { key: 'behavior', label: 'Investor Behavior', kind: 'fields', fields: [
    t('investor_category', 'Investor Category', 'select', { options: ['Investor', 'Trader', 'Both'] }),
    t('trader_type', 'Trader Type', 'select', { options: ['F&O', 'Intraday (Cash)', 'Swing'], showIf: (v) => ['Trader', 'Both'].includes(v.investor_category) }),
    t('investment_experience', 'Investment Experience', 'select', { options: ['Beginner', 'Intermediate', 'Experienced'] }),
    // several goals can apply: chips, saved as a list; an older single value reads as one (29 Dec 2026)
    t('financial_goals', 'Financial Goals', 'chips', { options: ['Retirement', 'Child Education', "Child's Marriage", 'Home Purchase', 'Wealth Creation', 'Tax Saving', 'Emergency Fund', 'Other'] }),
  ] },
  { key: 'incomes', label: 'Incomes', kind: 'table', columns: [
    t('income_type', 'Income Type', 'select', { options: ['Salary', 'Business', 'Rental', 'Interest & Dividends', 'Freelance', 'Other'] }),
    t('income_frequency', 'Frequency', 'select', { options: ['Monthly', 'Annual'] }), t('income_amount', 'Amount', 'currency'),
  ] },
  { key: 'general_info', label: 'General Information', kind: 'table', columns: [
    t('service_type', 'Service Type', 'select', { options: ['Gas Customer No.', 'Electricity Account No.', 'Water Account No.', 'Internet Account No.', 'Set Top Box Subscriber ID'] }),
    t('service_account_no', 'Account/Customer No.'), t('service_provider', 'Service Provider'), t('service_helpline', 'Helpline', 'number'),
  ] },
  { key: 'hospital', label: 'Preferred Hospital', kind: 'fields', fields: [t('hospital_contact_person', 'Contact Person'), t('hospital_contact_no', 'Contact No.', 'number'), t('hospital_address', 'Address', 'textarea')] },
  { key: 'police', label: 'Closest Police Station', kind: 'fields', fields: [t('police_contact_person', 'Contact Person'), t('police_contact_no', 'Contact No.', 'number'), t('police_address', 'Address', 'textarea')] },
  { key: 'helplines', label: 'Emergency/Ambulance Helplines', kind: 'table', columns: [t('helpline_name', 'Name'), t('helpline_number', 'Number', 'number')] },
  { key: 'advisory', label: 'Advisory Contacts', kind: 'table', columns: [
    t('advisory_type', 'Contact Type', 'select', { options: ['Family Doctor', 'Dentist', 'Chartered Accountant / Tax', 'Lawyer', 'Stock Broker', 'Insurance Agent', 'Other'] }),
    t('advisory_name', 'Name'), t('advisory_contact_no', 'Contact No.', 'number'), t('advisory_address', 'Address'),
  ] },
  { key: 'safe_storage', label: 'Safe Storage', kind: 'table', columns: [t('safe_bank_name', 'Bank Name'), t('safe_locker_no', 'Locker No.'), t('safe_key_location', 'Key Location')] },
  { key: 'digital_storage', label: 'Digital & Other Storage', kind: 'fields', fields: [t('digilocker_details', 'Digilocker Details', 'textarea'), t('other_storage', 'Other Storage', 'textarea')] },
  { key: 'physical_records', label: 'Location of Physical Records', kind: 'table', columns: [
    t('record_type', 'Document Type', 'select', { options: ['Bank Passbooks', 'FD Certificates', 'Insurance Policies', 'Property Papers', 'Vehicle RC', 'Loan Papers', 'Tax Records (ITR)', 'Birth Certificates', 'Marriage Certificate', 'Will', 'Power of Attorney', 'Other'] }),
    t('record_location', 'Location'),
  ] },
  { key: 'will', label: 'Will', kind: 'fields', fields: [
    t('will_exec1_name', 'Executor 1 - Name'), t('will_exec1_mobile', 'Executor 1 - Mobile Number', 'number'), t('will_exec1_email', 'Executor 1 - Email ID', 'email'),
    t('will_exec2_name', 'Executor 2 - Name'), t('will_exec2_mobile', 'Executor 2 - Mobile Number', 'number'), t('will_exec2_email', 'Executor 2 - Email ID', 'email'),
    t('will_other_documents', 'Other Important Documents', 'textarea'),
  ] },
  { key: 'mutual_funds', label: 'Mutual Funds', kind: 'table', columns: [t('mf_folio_no', 'Folio Number'), t('mf_fund_name', 'Name of Fund'), t('mf_applicant', 'Applicant'), t('mf_nominee', 'Nominee'), t('mf_amount_invested', 'Total Amount Invested', 'currency')] },
  { key: 'demat', label: 'Demat/Trading Account', kind: 'table', columns: [t('demat_name', 'Name'), t('demat_dp_id', 'DP ID'), t('demat_customer_id', 'Customer ID'), t('demat_nominee', 'Nominee')] },
  { key: 'bank_accounts', label: 'Bank Accounts', kind: 'table', columns: [t('bank_name', 'Name of Bank'), t('bank_account_no', 'Account No.'), t('bank_customer_id', 'Customer ID'), t('bank_account_type', 'Type of Account'), t('bank_applicant1', '1st Applicant'), t('bank_applicant2', '2nd Applicant'), t('bank_nominee', 'Nominee')] },
  { key: 'fixed_deposits', label: 'Fixed Deposits/Post Office Deposits', kind: 'table', columns: [t('fd_bank_name', 'Name of Bank/PO'), t('fd_certificate_no', 'Certificate No.'), t('fd_amount', 'Amount', 'currency'), t('fd_maturity_date', 'Maturity Date', 'date'), t('fd_nominee', 'Nominee'), t('fd_in_name_of', 'In The Name Of')] },
  { key: 'cards', label: 'Debit/Credit Cards', kind: 'table', columns: [t('card_bank_name', 'Name of Bank'), t('card_no', 'Card No.', 'card'), t('card_expiry', 'Expiry Date', 'month'), t('card_type', 'Type', 'select', { options: ['Debit', 'Credit'] })] },
  { key: 'life_insurance', label: 'Life Insurance', kind: 'table', columns: [t('life_company', 'Name of Company'), t('life_policy_no', 'Policy No.'), t('life_insured_amount', 'Insured Amount', 'currency'), t('life_maturity_date', 'Maturity Date', 'date'), t('life_nominee', 'Nominee'), t('life_beneficiary', 'Beneficiary')] },
  { key: 'health_insurance', label: 'Health Insurance', kind: 'table', columns: [t('health_company', 'Name of Company'), t('health_policy_no', 'Policy No.'), t('health_insured_amount', 'Insured Amount', 'currency'), t('health_end_date', 'End Date', 'date'), t('health_nominee', 'Nominee'), t('health_in_name_of', 'In The Name Of')] },
  { key: 'loans', label: 'Loan/EMI', kind: 'table', columns: [
    t('loan_type', 'Loan Type', 'select', { options: ['Home Loan', 'Car Loan', 'Personal Loan', 'Education Loan', 'Business Loan', 'Loan Against Property', 'Loan Against Securities', 'Other'] }),
    t('loan_lender', 'Lender Name'), t('loan_remaining_tenure', 'Remaining Tenure'), t('loan_emi_amount', 'EMI Amount', 'currency'),
  ] },
  { key: 'other_insurance', label: 'Other Insurance', kind: 'table', columns: [t('oins_company', 'Name of Company'), t('oins_policy_no', 'Policy No.'), t('oins_insured_amount', 'Insured Amount', 'currency'), t('oins_maturity_date', 'Maturity Date', 'date'), t('oins_nominee', 'Nominee')] },
  { key: 'annuities', label: 'Annuities/NPS/VPF/PRAN', kind: 'table', columns: [t('ann_company', 'Name of Company'), t('ann_account_no', 'Policy No./Account No.'), t('ann_amount', 'Amount', 'currency'), t('ann_maturity_date', 'Maturity Date', 'date'), t('ann_nominee', 'Nominee')] },
  { key: 'ppf', label: 'Public Provident Fund', kind: 'table', columns: [t('ppf_bank_branch', 'Bank and Branch'), t('ppf_account_no', 'Account No.'), t('ppf_amount', 'Amount', 'currency'), t('ppf_maturity_date', 'Maturity Date', 'date'), t('ppf_nominee', 'Nominee')] },
  { key: 'epf', label: 'Employee Provident/Pension Fund', kind: 'table', columns: [t('epf_uan', 'UAN'), t('epf_account_no', 'EPF/Pension Account Number'), t('epf_balance', 'EPF Account Balance', 'currency'), t('epf_pension_membership', 'EPF Pension Scheme Membership'), t('epf_nominee', 'Nominee')] },
  { key: 'property', label: 'Property Details', kind: 'table', columns: [t('prop_holder_name', 'Property Holder Name'), t('prop_account_no', 'Property Account Number'), t('prop_address', 'Address'), t('prop_purchase_date', 'Date of Purchase', 'date'), t('prop_nominee', 'Nominee')] },
  { key: 'vehicles', label: 'Vehicle Details', kind: 'table', columns: [t('veh_name_model', 'Name and Model No.'), t('veh_registration_no', 'Registration No.'), t('veh_purchase_date', 'Purchase Date', 'date'), t('veh_dealer', 'Dealer'), t('veh_owners', 'Owner(s)')] },
  { key: 'bonds', label: 'Bonds', kind: 'table', columns: [t('bond_name', 'Name'), t('bond_certificate_no', 'Certificate Number'), t('bond_nominee', 'Nominee'), t('bond_in_name_of', 'In The Name Of')] },
  { key: 'gold', label: 'Gold and Other Assets', kind: 'table', columns: [t('asset_details', 'Details'), t('asset_purchase_date', 'Purchase Date', 'date'), t('asset_amount', 'Amount', 'currency')] },
]

const BASE_BY = Object.fromEntries(BASE.map((s) => [s.key, s]))

// ---------------------------------------------------------------- 29 Dec 2026: family, profession, money, vehicles and a
// cleaner order (docs/DATA_TAB.md). Field extras used below:
//   showIf(vals) / requiredIf  as before          note(vals, ctx) a read-only line under the field (worked out, not saved)
//   help                       a muted hint        type 'month' | 'year' | 'yesno' | 'heading' | 'computed' (DataField.vue)
//   table: footer(rows, extra), unique (duplicate check), newRow (defaults), column showIf(row), column compute(row)
const sel = (key, label, options, extra = {}) => t(key, label, 'select', { options, ...extra })
const yn = (key, label, extra = {}) => t(key, label, 'yesno', extra)
const money = (key, label, extra = {}) => t(key, label, 'currency', extra)
const isIn = (key, list) => (v) => list.includes(v[key])

export const WORK_TYPES = ['Salaried (Job)', 'Business', 'Self-employed professional', 'Retired', 'Homemaker', 'Student', 'Not working']
const W = (...types) => (v) => types.includes(v.work_type)
const PROFESSIONAL = { key: 'professional', label: 'Professional', kind: 'fields', fields: [
  sel('work_type', 'Work type', WORK_TYPES),
  // Salaried (Job)
  sel('job_sector', 'Sector', ['Government', 'Public Sector (PSU)', 'Private'], { showIf: W('Salaried (Job)') }),
  t('company_name', 'Company name', 'text', { showIf: W('Salaried (Job)') }),
  // Designation and Industry: kept from before; shown with no Work type only when they hold a value (old data stays visible)
  t('designation', 'Designation', 'text', { showIf: (v) => v.work_type === 'Salaried (Job)' || (!v.work_type && !!v.designation) }),
  t('industry', 'Industry', 'text', { showIf: (v) => ['Salaried (Job)', 'Business'].includes(v.work_type) || (!v.work_type && !!v.industry) }),
  t('work_started', 'Started working in', 'month', { notFuture: true, showIf: W('Salaried (Job)'), note: (v, x) => x.experience(v.work_started, 'Total experience') }),
  t('job_since', 'In current job since', 'month', { notFuture: true, showIf: W('Salaried (Job)'), note: (v, x) => x.experience(v.job_since, 'In current job') }),
  t('prev_job_years', 'Previous job: years', 'number', { showIf: W('Salaried (Job)'), help: 'Optional' }),
  t('prev_job_months', 'Previous job: months', 'number', { showIf: W('Salaried (Job)'), help: 'Optional' }),
  // Business
  t('business_name', 'Business name', 'text', { showIf: W('Business') }),
  sel('business_nature', 'Nature of business', ['Trading', 'Manufacturing', 'Services', 'Retail', 'Other'], { showIf: W('Business') }),
  sel('business_type', 'Business type', ['Proprietorship', 'Partnership', 'Private Limited', 'LLP', 'Other'], { showIf: W('Business') }),
  t('business_since', 'In business since', 'year', { showIf: W('Business'), note: (v, x) => x.years(v.business_since, 'in business') }),
  sel('business_employees', 'Employees', ['1–10', '11–50', '51–200', '200+'], { showIf: W('Business') }),
  // DECISION-DT-01 (default, confirm): turnover bands
  sel('business_turnover', 'Annual turnover', ['Up to ₹40 L', '₹40 L–1 Cr', '₹1–5 Cr', '₹5–25 Cr', 'Above ₹25 Cr'], { showIf: W('Business'), help: 'Optional' }),
  // Self-employed professional
  sel('profession', 'Profession', ['Doctor', 'Chartered Accountant', 'Lawyer', 'Architect', 'Consultant', 'Other'], { showIf: W('Self-employed professional') }),
  t('practising_since', 'Practising since', 'year', { showIf: W('Self-employed professional'), note: (v, x) => x.years(v.practising_since, 'in practice') }),
  t('firm_name', 'Firm / clinic name', 'text', { showIf: W('Self-employed professional'), help: 'Optional' }),
  // Retired
  sel('retired_from', 'Retired from', ['Government', 'PSU', 'Private', 'Business', 'Other'], { showIf: W('Retired') }),
  t('retired_in', 'Retired in', 'year', { showIf: W('Retired') }),
  yn('pension', 'Gets a pension', { showIf: W('Retired') }),
  // DECISION-DT-02 (default, confirm): a pension is offered as an Incomes row, added only when the advisor presses Add
  money('pension_monthly', 'Monthly pension', { showIf: (v) => v.work_type === 'Retired' && v.pension === 'Yes', suggestIncome: 'Pension' }),
] }

const EDUCATION = ['School', 'Diploma', 'Graduate', 'Post-graduate', 'Professional (CA, Doctor, Lawyer …)', 'Doctorate']
const OCCUPATIONS = ['Salaried', 'Business', 'Self-employed professional', 'Homemaker', 'Retired', 'Not working']
const earning = isIn('spouse_occupation', ['Salaried', 'Business', 'Self-employed professional'])
// DECISION-DT-03 (default, confirm): a group member with this relationship gets a pointer line on the primary's tab; the
// fields stay editable
const SPOUSE = { key: 'spouse', label: 'Spouse', kind: 'fields', memberPointer: ['Spouse', 'Wife', 'Husband'], fields: [
  t('spouse_name', "Spouse's Name"), bg('spouse_blood_group', 'Spouse Blood Group'), dob('spouse_dob', 'Spouse DOB', 'age'), dob('wedding_anniversary', 'Wedding Anniversary'),
  sel('spouse_education', 'Education', EDUCATION),
  sel('spouse_occupation', 'Occupation', OCCUPATIONS),
  t('spouse_occupation_details', 'Occupation details', 'text', { showIf: earning, placeholder: 'e.g. Teacher, Govt school' }),
  money('spouse_income', 'Monthly income', { showIf: earning, help: 'Optional' }),
  yn('spouse_pension', 'Gets a pension', { showIf: (v) => v.spouse_occupation === 'Retired' }),
  money('spouse_pension_monthly', 'Monthly pension', { showIf: (v) => v.spouse_occupation === 'Retired' && v.spouse_pension === 'Yes', help: 'Optional' }),
] }

const PARENT_STATUS = ['Working', 'Retired', 'Not working', 'Deceased']
function parent(p, Label) {
  const st = (v) => v[`${p}_status`]
  const alive = (v) => st(v) !== 'Deceased'
  return [
    t(`${p}_heading`, Label, 'heading'),
    t(`${p}_name`, `${Label}'s Name`),
    sel(`${p}_status`, 'Status', PARENT_STATUS),
    { ...dob(`${p}_dob`, `${Label}'s DOB`, 'age'), showIf: alive },
    { ...bg(`${p}_blood_group`, `${Label}'s Blood Group`), showIf: alive },
    sel(`${p}_financially`, 'Financially', ['Independent', 'Partly dependent', 'Fully dependent'], { showIf: alive }),
    yn(`${p}_lives_with`, 'Lives with the client', { showIf: alive }),
    t(`${p}_occupation`, 'Occupation', 'text', { showIf: (v) => st(v) === 'Working' }),
    money(`${p}_income`, 'Monthly income', { showIf: (v) => st(v) === 'Working', help: 'Optional' }),
    yn(`${p}_pension`, 'Gets a pension', { showIf: (v) => st(v) === 'Retired' }),
    money(`${p}_pension_monthly`, 'Monthly pension', { showIf: (v) => st(v) === 'Retired' && v[`${p}_pension`] === 'Yes', help: 'Optional' }),
  ]
}
const PARENTS = { key: 'parents', label: 'Parents', kind: 'fields', memberPointer: ['Father', 'Mother'], fields: [...parent('father', 'Father'), ...parent('mother', 'Mother')] }

const BEHAVIOR = { ...BASE_BY.behavior, fields: [
  // DECISION-DT-04 (default, confirm): also a pill in the record's right panel
  sel('risk_appetite', 'Risk appetite', ['Conservative', 'Moderate', 'High (Aggressive)'], { help: "Advisor's view of the client. Not a formal risk profile.", helpAlways: true, note: (v, x) => x.updated(v.risk_appetite_meta) }),
  ...BASE_BY.behavior.fields,
] }

export const CHILD_EDUCATION = ['Not in school yet', 'School', 'College', 'Post-graduation', 'Studying abroad', 'Finished studies']
const STUDYING = ['School', 'College', 'Post-graduation', 'Studying abroad']
// DECISION-DT-05 (compliance to confirm): "Needs special care" is sensitive. It is shown only here, on the record's Data
// tab; never in lists, filters, search, exports, the Dashboard or notifications. A neutral label, never a diagnosis.
const CHILDREN = { key: 'children', label: 'Children', kind: 'table', rowName: ['child', 'children'], hint: 'Helps plan for their education and marriage.', memberPointer: ['Son', 'Daughter'], columns: [
  t('child_name', 'Name'),
  t('child_dob', 'Date of Birth', 'date', { notFuture: true, compute: (r, x) => x.age(r.child_dob) }),
  bg('child_blood_group', 'Blood Group'),
  sel('child_education', 'Education', CHILD_EDUCATION),
  t('child_class', 'Class / course', 'text', { showIf: (r) => STUDYING.includes(r.child_education), placeholder: 'e.g. Class 7, B.Com' }),
  t('child_higher_ed_year', 'Higher education starts', 'year', { maxAhead: 25 }),
  yn('child_special_care', 'Needs special care'),
  t('child_special_note', 'Note', 'text', { showIf: (r) => r.child_special_care === 'Yes', help: 'Optional' }),
] }

export const EXPENSE_TYPES = ['Rent', 'Groceries', 'Utility bills', 'School / college fees', 'Medical', 'Insurance premiums', 'Transport and fuel', 'Domestic help', 'Support to parents', 'Eating out and leisure', 'Other']
const EXPENSES = { key: 'expenses', label: 'Monthly Expenses', kind: 'table', newRow: { expense_frequency: 'Monthly' }, unique: true, footer: 'expenses',
  rowName: ['expense', 'expenses'], quick: 'expense', hint: 'Tap the usual ones to add them. Used to work out what the client can invest each month.', columns: [
  // Other: the name is asked in the same cell (no Name column)
  sel('expense', 'Expense', EXPENSE_TYPES, { other: { key: 'expense_name', placeholder: 'What is it? e.g. Gym', required: true } }),
  money('expense_amount', 'Amount'),
  sel('expense_frequency', 'How often', ['Monthly', 'Quarterly', 'Half-yearly', 'Yearly'], { clearable: false }),
  t('expense_per_month', 'Per month', 'computed', { compute: (r, x) => x.perMonth(r) }),
] }
const MONEY_SUMMARY = { key: 'money_summary', label: 'Money summary', kind: 'summary', open: true, fixed: true } // always open

// Amount before Frequency, which starts at Monthly: a chip puts the cursor straight in Amount
const INC = Object.fromEntries(BASE_BY.incomes.columns.map((c) => [c.key, c]))
const INCOMES = { ...BASE_BY.incomes, rowName: ['income', 'incomes'], quick: 'income_type', newRow: { income_frequency: 'Monthly' },
  hint: 'Tap to add. With Monthly Expenses, this shows what the client can invest.', columns: [
  { ...INC.income_type, options: ['Salary', 'Business', 'Rental', 'Interest & Dividends', 'Freelance', 'Pension', 'Other'] },
  INC.income_amount, { ...INC.income_frequency, clearable: false },
] }

const GENERAL_INFO = { ...BASE_BY.general_info, label: 'General Information', rowName: ['account', 'accounts'], quick: 'service_type', columns: [
  sel('service_type', 'Service Type', ['Electricity Account No.', 'Gas Customer No.', 'Water Account No.', 'Property Tax (Property ID)', 'Mobile Bill (Postpaid number / account)', 'WiFi / Internet Account No.', 'Set Top Box / DTH Subscriber ID', 'Other'], { other: { key: 'service_name', placeholder: 'Which? e.g. Society maintenance' } }),
  ...BASE_BY.general_info.columns.slice(1),
] }

const VEHICLES = { ...BASE_BY.vehicles, label: 'Vehicles', rowName: ['vehicle', 'vehicles'], hint: 'The IS is reminded before insurance or PUC runs out.', columns: [
  sel('veh_type', 'Type', ['Two-wheeler', 'Four-wheeler', 'Commercial', 'Other']),
  ...BASE_BY.vehicles.columns.slice(0, 2),
  sel('veh_fuel', 'Fuel', ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid']),
  t('veh_puc_till', 'PUC valid till', 'date', { showIf: (r) => r.veh_fuel !== 'Electric', expiry: true }),
  t('veh_insurance_till', 'Insurance valid till', 'date', { expiry: true }),
  t('veh_insurer', 'Insurer', 'text', { help: 'Optional' }),
  // Dealer: not needed any more; shown only on a vehicle that already has one
  ...BASE_BY.vehicles.columns.slice(2).map((c) => (c.key === 'veh_dealer' ? { ...c, legacy: true } : c)),
] }

// Groups (small headings, not collapsible). Reference starts closed; a section there with data opens itself.
export const DATA_GROUPS = [
  { key: 'core', label: '' },
  { key: 'profile', label: 'Profile' },
  { key: 'family', label: 'Family' },
  { key: 'money', label: 'Income and spending' },
  { key: 'holdings', label: 'Holdings and liabilities' },
  { key: 'estate', label: 'Estate' },
  { key: 'household', label: 'Household accounts' },
  { key: 'reference', label: 'Contacts and records', reference: true },
]
const ORDER = {
  core: ['identity', 'product', 'contact', 'email', 'address', 'identity_docs', 'social'],
  profile: ['professional', 'behavior', 'medical'],
  family: ['spouse', 'parents', 'children', 'emergency'],
  money: ['incomes', 'expenses', 'money_summary'],
  holdings: ['mutual_funds', 'demat', 'bank_accounts', 'fixed_deposits', 'cards', 'life_insurance', 'health_insurance', 'loans', 'other_insurance', 'annuities', 'ppf', 'epf', 'property', 'vehicles', 'bonds', 'gold'],
  estate: ['will'],
  household: ['general_info'],
  reference: ['hospital', 'police', 'helplines', 'advisory', 'safe_storage', 'digital_storage', 'physical_records'],
}
// Row names ("+ Add loan", "2 loans") and quick-add chips (quick: the column whose options are offered as chips)
const ROWS = {
  mutual_funds: ['fund', 'funds'], demat: ['account', 'accounts'], bank_accounts: ['account', 'accounts'], fixed_deposits: ['deposit', 'deposits'],
  cards: ['card', 'cards'], life_insurance: ['policy', 'policies'], health_insurance: ['policy', 'policies'], loans: ['loan', 'loans'],
  other_insurance: ['policy', 'policies'], annuities: ['account', 'accounts'], ppf: ['account', 'accounts'], epf: ['account', 'accounts'],
  property: ['property', 'properties'], bonds: ['bond', 'bonds'], gold: ['asset', 'assets'], helplines: ['helpline', 'helplines'],
  advisory: ['contact', 'contacts'], safe_storage: ['locker', 'lockers'], physical_records: ['document', 'documents'],
}
const QUICK = { loans: { quick: 'loan_type', quickRepeat: true }, advisory: { quick: 'advisory_type' }, physical_records: { quick: 'record_type' } }
const NEW = { professional: PROFESSIONAL, spouse: SPOUSE, parents: PARENTS, behavior: BEHAVIOR, children: CHILDREN, incomes: INCOMES, expenses: EXPENSES, money_summary: MONEY_SUMMARY, general_info: GENERAL_INFO, vehicles: VEHICLES }
export const DATA_SECTIONS = Object.entries(ORDER).flatMap(([group, keys]) => keys.map((k) => {
  const s = NEW[k] || BASE_BY[k]
  if (!s) throw new Error(`Data tab: no section ${k}`)
  return { ...(ROWS[k] ? { rowName: ROWS[k] } : {}), ...(QUICK[k] || {}), ...s, group, ...(group === 'reference' ? { open: false, openIfFilled: true } : {}) }
}))
/** Every saved key of a section (fields, or the table's own key) - to tell whether it has data. */
export const isFilled = (v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '' && v !== false)
export const sectionHasData = (s, extra = {}) => (s.kind === 'table' ? (extra[s.key] || []).length > 0 : (s.fields || []).some((f) => f.type !== 'heading' && isFilled(extra[f.key])))

// Fields shown on the Verified (Transaction) side - only platform-sourced values (D03 §17)
export const VERIFIED_FIELDS = ['first_name', 'middle_name', 'last_name', 'date_of_birth', 'gender', 'pan']
