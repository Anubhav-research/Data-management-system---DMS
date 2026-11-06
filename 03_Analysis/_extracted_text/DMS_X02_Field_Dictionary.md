# DMS_X02_Field_Dictionary.xlsx

## SHEET: CLIENT_CORE [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Rules / Values
A2=client_id â€– B2=Client ID â€– C2=Auto text â€– D2=Yes â€– E2=System â€– F2=Unique, never reused, shown in the right panel and in lists.
A3=stage â€– B3=Stage â€– C3=Select â€– D3=Yes â€– E3=System â€– F3=Pool, Prospect, Lead, Investor.
A4=assigned_to â€– B4=Assigned To â€– C4=User link â€– D4=Yes (not Pool) â€– E4=System, Admin â€– F4=The IS who currently owns the record.
A5=source_is â€– B5=Source IS â€– C5=User link â€– D5=Yes (not Pool) â€– E5=System â€– F5=The IS who first converted as an Investor. Never changes.
A6=data_code â€– B6=Data Code â€– C6=Link â€– D6=Investor only â€– E6=System â€– F6=Format INS500XXX, permanent.
A7=takeover_date â€– B7=Takeover Date â€– C7=Date â€– D7=Prospect and Lead â€– E7=System â€– F7=Starts the 730-day cap. Resets on re-conversion and on IS Mapping.
A8=rem_days â€– B8=Rem. Days â€– C8=Number â€– D8=Prospect, Lead, Investor â€– E8=System â€– F8=Days left on the active timer. Calculated.
A9=customer_type â€– B9=Customer Type â€– C9=Select â€– D9=No â€– E9=IS (owner) â€– F9=Individual, Non-Individual. Default Individual. Shown in the right panel.
A10=cid â€– B10=Transaction Platform CID â€– C10=Text â€– D10=Investor â€– E10=System â€– F10=Set when PAN/CID verification succeeds. PAN itself is entered in the Identity Documents section of the Data tab.
A11=call_status â€– B11=Call Status â€– C11=Select â€– D11=No â€– E11=System â€– F11=Taken from the last call outcome.
A12=last_called â€– B12=Last Called â€– C12=Date-time â€– D12=No â€– E12=System â€– F12=Time of the latest call log.
A13=upcoming_event â€– B13=Upcoming Event â€– C13=Date-time â€– D13=No â€– E13=System â€– F13=Next future event linked to the client.

## SHEET: DATA_TAB_LAYOUT [visible]
A1=Order â€– B1=Section â€– C1=Layout â€– D1=Max Rows â€– E1=Notes
A2=1 â€– B2=Identity â€– C2=Fields â€– D2=n/a
A3=2 â€– B3=Product Interest â€– C3=Checkboxes â€– D3=n/a
A4=3 â€– B4=Contact â€– C4=Repeating rows â€– D4=10
A5=4 â€– B5=Email â€– C5=Repeating rows â€– D5=No maximum set
A6=5 â€– B6=Address â€– C6=Repeating rows â€– D6=10
A7=6 â€– B7=Medical & Donor Details â€– C7=Fields â€– D7=n/a
A8=7 â€– B8=Professional â€– C8=Fields â€– D8=n/a
A9=8 â€– B9=Identity Documents â€– C9=Fields â€– D9=n/a â€– E9=PAN lives here
A10=9 â€– B10=Spouse â€– C10=Fields â€– D10=n/a
A11=10 â€– B11=Parents â€– C11=Fields â€– D11=n/a
A12=11 â€– B12=Children â€– C12=Fields â€– D12=n/a
A13=12 â€– B13=Emergency Contact â€– C13=Fields â€– D13=n/a
A14=13 â€– B14=Investor Behavior â€– C14=Fields â€– D14=n/a
A15=14 â€– B15=Incomes â€– C15=Repeating rows â€– D15=No maximum set
A16=15 â€– B16=General Information â€– C16=Repeating rows â€– D16=No maximum set
A17=16 â€– B17=Preferred Hospital â€– C17=Fields â€– D17=n/a
A18=17 â€– B18=Closest Police Station â€– C18=Fields â€– D18=n/a
A19=18 â€– B19=Emergency/Ambulance Helplines â€– C19=Repeating rows â€– D19=No maximum set
A20=19 â€– B20=Advisory Contacts â€– C20=Repeating rows â€– D20=No maximum set
A21=20 â€– B21=Safe Storage â€– C21=Repeating rows â€– D21=No maximum set
A22=21 â€– B22=Digital & Other Storage â€– C22=Fields â€– D22=n/a
A23=22 â€– B23=Location of Physical Records â€– C23=Repeating rows â€– D23=No maximum set
A24=23 â€– B24=Will â€– C24=Fields â€– D24=n/a
A25=24 â€– B25=Mutual Funds â€– C25=Repeating rows â€– D25=No maximum set
A26=25 â€– B26=Demat/Trading Account â€– C26=Repeating rows â€– D26=No maximum set
A27=26 â€– B27=Bank Accounts â€– C27=Repeating rows â€– D27=No maximum set
A28=27 â€– B28=Fixed Deposits/Post Office Deposits â€– C28=Repeating rows â€– D28=No maximum set
A29=28 â€– B29=Debit/Credit Cards â€– C29=Repeating rows â€– D29=No maximum set
A30=29 â€– B30=Life Insurance â€– C30=Repeating rows â€– D30=No maximum set
A31=30 â€– B31=Health Insurance â€– C31=Repeating rows â€– D31=No maximum set
A32=31 â€– B32=Loan/EMI â€– C32=Repeating rows â€– D32=No maximum set
A33=32 â€– B33=Other Insurance â€– C33=Repeating rows â€– D33=No maximum set
A34=33 â€– B34=Annuities/NPS/VPF/PRAN â€– C34=Repeating rows â€– D34=No maximum set
A35=34 â€– B35=Public Provident Fund â€– C35=Repeating rows â€– D35=No maximum set
A36=35 â€– B36=Employee Provident/Pension Fund â€– C36=Repeating rows â€– D36=No maximum set
A37=36 â€– B37=Property Details â€– C37=Repeating rows â€– D37=No maximum set
A38=37 â€– B38=Vehicle Details â€– C38=Repeating rows â€– D38=No maximum set
A39=38 â€– B39=Bonds â€– C39=Repeating rows â€– D39=No maximum set
A40=39 â€– B40=Gold and Other Assets â€– C40=Repeating rows â€– D40=No maximum set

## SHEET: DATA_TAB_FIELDS [visible]
A1=Section â€– B1=Seq â€– C1=Label â€– D1=Field Key â€– E1=Type â€– F1=Required â€– G1=Values / Rules
A2=Identity â€– B2=1 â€– C2=First Name â€– D2=first_name â€– E2=Text â€– F2=Yes â€– G2=Approval needed on edit.
A3=Identity â€– B3=2 â€– C3=Middle Name â€– D3=middle_name â€– E3=Text â€– F3=No â€– G3=Approval needed on edit.
A4=Identity â€– B4=3 â€– C4=Last Name â€– D4=last_name â€– E4=Text â€– F4=No â€– G4=Approval needed on edit.
A5=Identity â€– B5=4 â€– C5=Name at Birth â€– D5=name_at_birth â€– E5=Text â€– F5=No
A6=Identity â€– B6=5 â€– C6=Date of Birth â€– D6=date_of_birth â€– E6=Date â€– F6=No â€– G6=DD/MM/YYYY. Cannot be a future date.
A7=Identity â€– B7=6 â€– C7=Time of Birth â€– D7=time_of_birth â€– E7=Time (HH:MM) â€– F7=No
A8=Identity â€– B8=7 â€– C8=Place of Birth â€– D8=place_of_birth â€– E8=Text â€– F8=No
A9=Identity â€– B9=8 â€– C9=Gender â€– D9=gender â€– E9=Dropdown â€– F9=No â€– G9=Female, Male, Transgender, Others.
A10=Identity â€– B10=9 â€– C10=Language â€– D10=language â€– E10=Dropdown â€– F10=No â€– G10=See DMS_X06 DATA_TAB_VALUES. "Others" opens a free-text box.
A11=Identity â€– B11=10 â€– C11=Nationality â€– D11=nationality â€– E11=Dropdown â€– F11=No â€– G11=See DMS_X06 DATA_TAB_VALUES. "Others" opens a free-text box.
A12=Identity â€– B12=11 â€– C12=Blood Group â€– D12=blood_group â€– E12=Dropdown â€– F12=No â€– G12=A+, A−, B+, B−, AB+, AB−, O+, O−, Not Known.
A13=Identity â€– B13=12 â€– C13=Relationship with Primary â€– D13=relationship_with_primary â€– E13=Text â€– F13=Yes â€– G13=Primary record: automatically "Primary" and not editable. Group Members: free text, mandatory.
A15=Product Interest â€– B15=1 â€– C15=MF Equity / Hybrid â€– D15=pi_mf_equity_hybrid â€– E15=Checkbox â€– F15=No
A16=Product Interest â€– B16=2 â€– C16=MF Debt â€– D16=pi_mf_debt â€– E16=Checkbox â€– F16=No
A17=Product Interest â€– B17=3 â€– C17=MF SIF â€– D17=pi_mf_sif â€– E17=Checkbox â€– F17=No
A18=Product Interest â€– B18=4 â€– C18=MF Gift City â€– D18=pi_mf_gift_city â€– E18=Checkbox â€– F18=No
A19=Product Interest â€– B19=5 â€– C19=Fixed Deposit (FD) â€– D19=pi_fd â€– E19=Checkbox â€– F19=No
A20=Product Interest â€– B20=6 â€– C20=RBI Bond â€– D20=pi_rbi_bond â€– E20=Checkbox â€– F20=No
A21=Product Interest â€– B21=7 â€– C21=Capital Gain Bond â€– D21=pi_capital_gain_bond â€– E21=Checkbox â€– F21=No
A22=Product Interest â€– B22=8 â€– C22=NCD â€– D22=pi_ncd â€– E22=Checkbox â€– F22=No
A23=Product Interest â€– B23=9 â€– C23=Others â€– D23=pi_others â€– E23=Text (free text) â€– F23=No â€– G23=A checkbox with a text box beside it.
A25=Medical & Donor Details â€– B25=1 â€– C25=Organ Donor â€– D25=organ_donor â€– E25=Checkbox â€– F25=No â€– G25=Yes / No.
A26=Medical & Donor Details â€– B26=2 â€– C26=Organ Donor ID â€– D26=organ_donor_id â€– E26=Text â€– F26=Yes if Organ Donor = Yes â€– G26=Shown only when Organ Donor is Yes.
A27=Medical & Donor Details â€– B27=3 â€– C27=Medical Ailments (if any) â€– D27=medical_ailments â€– E27=Text (multi-line) â€– F27=No
A28=Medical & Donor Details â€– B28=4 â€– C28=Allergies (if any) â€– D28=allergies â€– E28=Text (multi-line) â€– F28=No
A30=Professional â€– B30=1 â€– C30=Designation â€– D30=designation â€– E30=Text â€– F30=No
A31=Professional â€– B31=2 â€– C31=Industry â€– D31=industry â€– E31=Text â€– F31=No
A33=Identity Documents â€– B33=1 â€– C33=PAN â€– D33=pan â€– E33=Text â€– F33=No â€– G33=Format AAAAA9999A. Full value visible to all roles. Required for Convert to Investor.
A34=Identity Documents â€– B34=2 â€– C34=Ration Card No. â€– D34=ration_card_no â€– E34=Text â€– F34=No
A35=Identity Documents â€– B35=3 â€– C35=Passport No. â€– D35=passport_no â€– E35=Text â€– F35=No
A36=Identity Documents â€– B36=4 â€– C36=Passport Valid Till â€– D36=passport_valid_till â€– E36=Date â€– F36=No
A37=Identity Documents â€– B37=5 â€– C37=Driver's License No. â€– D37=dl_no â€– E37=Text â€– F37=No
A38=Identity Documents â€– B38=6 â€– C38=License Valid Till â€– D38=dl_valid_till â€– E38=Date â€– F38=No
A39=Identity Documents â€– B39=7 â€– C39=Voter's ID Card No. â€– D39=voter_id_no â€– E39=Text â€– F39=No
A41=Spouse â€– B41=1 â€– C41=Spouse's Name â€– D41=spouse_name â€– E41=Text â€– F41=No
A42=Spouse â€– B42=2 â€– C42=Spouse Blood Group â€– D42=spouse_blood_group â€– E42=Dropdown â€– F42=No â€– G42=Same values as Blood Group.
A43=Spouse â€– B43=3 â€– C43=Spouse DOB â€– D43=spouse_dob â€– E43=Date â€– F43=No â€– G43=Cannot be a future date.
A44=Spouse â€– B44=4 â€– C44=Wedding Anniversary â€– D44=wedding_anniversary â€– E44=Date â€– F44=No â€– G44=Cannot be a future date.
A46=Parents â€– B46=1 â€– C46=Father's Name â€– D46=father_name â€– E46=Text â€– F46=No
A47=Parents â€– B47=2 â€– C47=Father's DOB â€– D47=father_dob â€– E47=Date â€– F47=No
A48=Parents â€– B48=3 â€– C48=Father's Blood Group â€– D48=father_blood_group â€– E48=Dropdown â€– F48=No
A49=Parents â€– B49=4 â€– C49=Mother's Name â€– D49=mother_name â€– E49=Text â€– F49=No
A50=Parents â€– B50=5 â€– C50=Mother's DOB â€– D50=mother_dob â€– E50=Date â€– F50=No
A51=Parents â€– B51=6 â€– C51=Mother's Blood Group â€– D51=mother_blood_group â€– E51=Dropdown â€– F51=No
A53=Children â€– B53=1 â€– C53=First Child's Name â€– D53=child1_name â€– E53=Text â€– F53=No
A54=Children â€– B54=2 â€– C54=First Child DOB â€– D54=child1_dob â€– E54=Date â€– F54=No
A55=Children â€– B55=3 â€– C55=First Child Blood Group â€– D55=child1_blood_group â€– E55=Dropdown â€– F55=No
A56=Children â€– B56=4 â€– C56=Second Child's Name â€– D56=child2_name â€– E56=Text â€– F56=No
A57=Children â€– B57=5 â€– C57=Second Child DOB â€– D57=child2_dob â€– E57=Date â€– F57=No
A58=Children â€– B58=6 â€– C58=Second Child Blood Group â€– D58=child2_blood_group â€– E58=Dropdown â€– F58=No
A60=Emergency Contact â€– B60=1 â€– C60=Name â€– D60=ec_name â€– E60=Text â€– F60=No
A61=Emergency Contact â€– B61=2 â€– C61=Contact No. â€– D61=ec_contact_no â€– E61=Number â€– F61=No
A62=Emergency Contact â€– B62=3 â€– C62=At Work - Name â€– D62=ec_work_name â€– E62=Text â€– F62=No
A63=Emergency Contact â€– B63=4 â€– C63=At Work - Contact No. â€– D63=ec_work_contact_no â€– E63=Number â€– F63=No
A64=Emergency Contact â€– B64=5 â€– C64=At School 1 - Name â€– D64=ec_school1_name â€– E64=Text â€– F64=No
A65=Emergency Contact â€– B65=6 â€– C65=At School 1 - Contact No. â€– D65=ec_school1_contact_no â€– E65=Number â€– F65=No
A66=Emergency Contact â€– B66=7 â€– C66=At School 2 - Name â€– D66=ec_school2_name â€– E66=Text â€– F66=No
A67=Emergency Contact â€– B67=8 â€– C67=At School 2 - Contact No. â€– D67=ec_school2_contact_no â€– E67=Number â€– F67=No
A69=Investor Behavior â€– B69=1 â€– C69=Investor Category â€– D69=investor_category â€– E69=Dropdown â€– F69=No â€– G69=Trader, Investor, Others.
A70=Investor Behavior â€– B70=2 â€– C70=Trader Type â€– D70=trader_type â€– E70=Dropdown â€– F70=No â€– G70=F&O, Intraday (Cash), Swing. Shown only when Investor Category includes Trader.
A71=Investor Behavior â€– B71=3 â€– C71=Investment Experience â€– D71=investment_experience â€– E71=Dropdown â€– F71=No â€– G71=Beginner, Intermediate, Experienced.
A72=Investor Behavior â€– B72=4 â€– C72=Financial Goals â€– D72=financial_goals â€– E72=Checkbox (multi) â€– F72=No â€– G72=Retirement, Child Education, Home Purchase, Wealth Creation, Tax Saving, Other.
A74=Preferred Hospital â€– B74=1 â€– C74=Contact Person â€– D74=hospital_contact_person â€– E74=Text â€– F74=No
A75=Preferred Hospital â€– B75=2 â€– C75=Contact No. â€– D75=hospital_contact_no â€– E75=Number â€– F75=No
A76=Preferred Hospital â€– B76=3 â€– C76=Address â€– D76=hospital_address â€– E76=Text (multi-line) â€– F76=No
A78=Closest Police Station â€– B78=1 â€– C78=Contact Person â€– D78=police_contact_person â€– E78=Text â€– F78=No
A79=Closest Police Station â€– B79=2 â€– C79=Contact No. â€– D79=police_contact_no â€– E79=Number â€– F79=No
A80=Closest Police Station â€– B80=3 â€– C80=Address â€– D80=police_address â€– E80=Text (multi-line) â€– F80=No
A82=Digital & Other Storage â€– B82=1 â€– C82=Digilocker Details â€– D82=digilocker_details â€– E82=Text (multi-line) â€– F82=No
A83=Digital & Other Storage â€– B83=2 â€– C83=Other Storage â€– D83=other_storage â€– E83=Text (multi-line) â€– F83=No
A85=Will â€– B85=1 â€– C85=Executor 1 - Name â€– D85=will_exec1_name â€– E85=Text â€– F85=No
A86=Will â€– B86=2 â€– C86=Executor 1 - Mobile Number â€– D86=will_exec1_mobile â€– E86=Number â€– F86=No
A87=Will â€– B87=3 â€– C87=Executor 1 - Email ID â€– D87=will_exec1_email â€– E87=Text â€– F87=No â€– G87=Valid email format.
A88=Will â€– B88=4 â€– C88=Executor 2 - Name â€– D88=will_exec2_name â€– E88=Text â€– F88=No
A89=Will â€– B89=5 â€– C89=Executor 2 - Mobile Number â€– D89=will_exec2_mobile â€– E89=Number â€– F89=No
A90=Will â€– B90=6 â€– C90=Executor 2 - Email ID â€– D90=will_exec2_email â€– E90=Text â€– F90=No â€– G90=Valid email format.
A91=Will â€– B91=7 â€– C91=Other Important Documents â€– D91=will_other_documents â€– E91=Text (multi-line) â€– F91=No

## SHEET: DATA_TAB_TABLES [visible]
A1=Section â€– B1=Col â€– C1=Column Label â€– D1=Field Key â€– E1=Type â€– F1=Notes
A2=Contact â€– B2=1 â€– C2=Contact Type â€– D2=contact_type â€– E2=Dropdown â€– F2=Office, Residence, Others.
A3=Contact â€– B3=2 â€– C3=Mobile No. â€– D3=mobile_no â€– E3=Number â€– F3=Approval needed on add, edit and delete.
A4=Contact â€– B4=3 â€– C4=Is WhatsApp Number â€– D4=is_whatsapp â€– E4=Checkbox â€– F4=Changes without approval. Maximum 10 rows.
A5=Email â€– B5=1 â€– C5=Email Address â€– D5=email_address â€– E5=Text â€– F5=Valid email. Approval needed on add, edit and delete.
A6=Address â€– B6=1 â€– C6=Address Type â€– D6=address_type â€– E6=Dropdown â€– F6=Present, Permanent, Office, Correspondence, Others.
A7=Address â€– B7=2 â€– C7=Address â€– D7=address â€– E7=Text (multi-line)
A8=Address â€– B8=3 â€– C8=City â€– D8=city â€– E8=Text
A9=Address â€– B9=4 â€– C9=PIN â€– D9=pin â€– E9=Number â€– F9=6 digits.
A10=Address â€– B10=5 â€– C10=State â€– D10=state â€– E10=Text
A11=Address â€– B11=6 â€– C11=Country â€– D11=country â€– E11=Text â€– F11=Maximum 10 rows.
A12=Incomes â€– B12=1 â€– C12=Income Type â€– D12=income_type â€– E12=Dropdown â€– F12=Salary, Business, Rental, Interest & Dividends, Freelance, Other.
A13=Incomes â€– B13=2 â€– C13=Frequency â€– D13=income_frequency â€– E13=Dropdown â€– F13=Monthly, Annual.
A14=Incomes â€– B14=3 â€– C14=Amount â€– D14=income_amount â€– E14=Currency
A15=General Information â€– B15=1 â€– C15=Service Type â€– D15=service_type â€– E15=Dropdown â€– F15=Gas Customer No., Electricity Account No., Water Account No., Internet Account No., Set Top Box Subscriber ID.
A16=General Information â€– B16=2 â€– C16=Account/Customer No. â€– D16=service_account_no â€– E16=Text
A17=General Information â€– B17=3 â€– C17=Service Provider â€– D17=service_provider â€– E17=Text
A18=General Information â€– B18=4 â€– C18=Helpline â€– D18=service_helpline â€– E18=Number
A19=Emergency/Ambulance Helplines â€– B19=1 â€– C19=Name â€– D19=helpline_name â€– E19=Text
A20=Emergency/Ambulance Helplines â€– B20=2 â€– C20=Number â€– D20=helpline_number â€– E20=Number
A21=Advisory Contacts â€– B21=1 â€– C21=Contact Type â€– D21=advisory_type â€– E21=Dropdown â€– F21=Financial Adviser, Stock Broker, Chartered Accountant, Tax Consultant, Insurance Consultant, Family Doctor, Family Dentist. The same type can repeat.
A22=Advisory Contacts â€– B22=2 â€– C22=Name â€– D22=advisory_name â€– E22=Text
A23=Advisory Contacts â€– B23=3 â€– C23=Contact No. â€– D23=advisory_contact_no â€– E23=Number
A24=Advisory Contacts â€– B24=4 â€– C24=Address â€– D24=advisory_address â€– E24=Text (multi-line)
A25=Safe Storage â€– B25=1 â€– C25=Bank Name â€– D25=safe_bank_name â€– E25=Text
A26=Safe Storage â€– B26=2 â€– C26=Locker No. â€– D26=safe_locker_no â€– E26=Text
A27=Safe Storage â€– B27=3 â€– C27=Key Location â€– D27=safe_key_location â€– E27=Text
A28=Location of Physical Records â€– B28=1 â€– C28=Document Type â€– D28=record_type â€– E28=Dropdown â€– F28=Bank Passbooks, FD Certificates, Birth Certificates, Marriage Certificates, Tax Records, Accounting Records, Property Title, Car Title, Other Title, Power of Attorney, Mortgage, Keys.
A29=Location of Physical Records â€– B29=2 â€– C29=Location â€– D29=record_location â€– E29=Text
A30=Mutual Funds â€– B30=1 â€– C30=Folio Number â€– D30=mf_folio_no â€– E30=Text
A31=Mutual Funds â€– B31=2 â€– C31=Name of Fund â€– D31=mf_fund_name â€– E31=Text
A32=Mutual Funds â€– B32=3 â€– C32=Applicant â€– D32=mf_applicant â€– E32=Text
A33=Mutual Funds â€– B33=4 â€– C33=Nominee â€– D33=mf_nominee â€– E33=Text
A34=Mutual Funds â€– B34=5 â€– C34=Total Amount Invested â€– D34=mf_amount_invested â€– E34=Currency
A35=Demat/Trading Account â€– B35=1 â€– C35=Name â€– D35=demat_name â€– E35=Text
A36=Demat/Trading Account â€– B36=2 â€– C36=DP ID â€– D36=demat_dp_id â€– E36=Text
A37=Demat/Trading Account â€– B37=3 â€– C37=Customer ID â€– D37=demat_customer_id â€– E37=Text
A38=Demat/Trading Account â€– B38=4 â€– C38=Nominee â€– D38=demat_nominee â€– E38=Text
A39=Bank Accounts â€– B39=1 â€– C39=Name of Bank â€– D39=bank_name â€– E39=Text
A40=Bank Accounts â€– B40=2 â€– C40=Account No. â€– D40=bank_account_no â€– E40=Text
A41=Bank Accounts â€– B41=3 â€– C41=Customer ID â€– D41=bank_customer_id â€– E41=Text
A42=Bank Accounts â€– B42=4 â€– C42=Type of Account â€– D42=bank_account_type â€– E42=Text
A43=Bank Accounts â€– B43=5 â€– C43=1st Applicant â€– D43=bank_applicant1 â€– E43=Text
A44=Bank Accounts â€– B44=6 â€– C44=2nd Applicant â€– D44=bank_applicant2 â€– E44=Text
A45=Bank Accounts â€– B45=7 â€– C45=Nominee â€– D45=bank_nominee â€– E45=Text
A46=Fixed Deposits/Post Office Deposits â€– B46=1 â€– C46=Name of Bank/PO â€– D46=fd_bank_name â€– E46=Text
A47=Fixed Deposits/Post Office Deposits â€– B47=2 â€– C47=Certificate No. â€– D47=fd_certificate_no â€– E47=Text
A48=Fixed Deposits/Post Office Deposits â€– B48=3 â€– C48=Amount â€– D48=fd_amount â€– E48=Currency
A49=Fixed Deposits/Post Office Deposits â€– B49=4 â€– C49=Maturity Date â€– D49=fd_maturity_date â€– E49=Date
A50=Fixed Deposits/Post Office Deposits â€– B50=5 â€– C50=Nominee â€– D50=fd_nominee â€– E50=Text
A51=Fixed Deposits/Post Office Deposits â€– B51=6 â€– C51=In The Name Of â€– D51=fd_in_name_of â€– E51=Text
A52=Debit/Credit Cards â€– B52=1 â€– C52=Name of Bank â€– D52=card_bank_name â€– E52=Text
A53=Debit/Credit Cards â€– B53=2 â€– C53=Card No. â€– D53=card_no â€– E53=Text â€– F53=Displayed masked except the last 4 digits.
A54=Debit/Credit Cards â€– B54=3 â€– C54=Expiry Date â€– D54=card_expiry â€– E54=Date â€– F54=Month and year.
A55=Debit/Credit Cards â€– B55=4 â€– C55=Type â€– D55=card_type â€– E55=Dropdown â€– F55=Debit, Credit.
A56=Life Insurance â€– B56=1 â€– C56=Name of Company â€– D56=life_company â€– E56=Text
A57=Life Insurance â€– B57=2 â€– C57=Policy No. â€– D57=life_policy_no â€– E57=Text
A58=Life Insurance â€– B58=3 â€– C58=Insured Amount â€– D58=life_insured_amount â€– E58=Currency
A59=Life Insurance â€– B59=4 â€– C59=Maturity Date â€– D59=life_maturity_date â€– E59=Date
A60=Life Insurance â€– B60=5 â€– C60=Nominee â€– D60=life_nominee â€– E60=Text
A61=Life Insurance â€– B61=6 â€– C61=Beneficiary â€– D61=life_beneficiary â€– E61=Text
A62=Health Insurance â€– B62=1 â€– C62=Name of Company â€– D62=health_company â€– E62=Text
A63=Health Insurance â€– B63=2 â€– C63=Policy No. â€– D63=health_policy_no â€– E63=Text
A64=Health Insurance â€– B64=3 â€– C64=Insured Amount â€– D64=health_insured_amount â€– E64=Currency
A65=Health Insurance â€– B65=4 â€– C65=End Date â€– D65=health_end_date â€– E65=Date
A66=Health Insurance â€– B66=5 â€– C66=Nominee â€– D66=health_nominee â€– E66=Text
A67=Health Insurance â€– B67=6 â€– C67=In The Name Of â€– D67=health_in_name_of â€– E67=Text
A68=Loan/EMI â€– B68=1 â€– C68=Loan Type â€– D68=loan_type â€– E68=Dropdown â€– F68=Home Loan, Car Loan, Personal Loan, Education Loan, Business Loan, Loan Against Property, Loan Against Securities, Other (free text).
A69=Loan/EMI â€– B69=2 â€– C69=Lender Name â€– D69=loan_lender â€– E69=Text
A70=Loan/EMI â€– B70=3 â€– C70=Remaining Tenure â€– D70=loan_remaining_tenure â€– E70=Text
A71=Loan/EMI â€– B71=4 â€– C71=EMI Amount â€– D71=loan_emi_amount â€– E71=Currency
A72=Other Insurance â€– B72=1 â€– C72=Name of Company â€– D72=oins_company â€– E72=Text
A73=Other Insurance â€– B73=2 â€– C73=Policy No. â€– D73=oins_policy_no â€– E73=Text
A74=Other Insurance â€– B74=3 â€– C74=Insured Amount â€– D74=oins_insured_amount â€– E74=Currency
A75=Other Insurance â€– B75=4 â€– C75=Maturity Date â€– D75=oins_maturity_date â€– E75=Date
A76=Other Insurance â€– B76=5 â€– C76=Nominee â€– D76=oins_nominee â€– E76=Text
A77=Annuities/NPS/VPF/PRAN â€– B77=1 â€– C77=Name of Company â€– D77=ann_company â€– E77=Text
A78=Annuities/NPS/VPF/PRAN â€– B78=2 â€– C78=Policy No./Account No. â€– D78=ann_account_no â€– E78=Text
A79=Annuities/NPS/VPF/PRAN â€– B79=3 â€– C79=Amount â€– D79=ann_amount â€– E79=Currency
A80=Annuities/NPS/VPF/PRAN â€– B80=4 â€– C80=Maturity Date â€– D80=ann_maturity_date â€– E80=Date
A81=Annuities/NPS/VPF/PRAN â€– B81=5 â€– C81=Nominee â€– D81=ann_nominee â€– E81=Text
A82=Public Provident Fund â€– B82=1 â€– C82=Bank and Branch â€– D82=ppf_bank_branch â€– E82=Text
A83=Public Provident Fund â€– B83=2 â€– C83=Account No. â€– D83=ppf_account_no â€– E83=Text
A84=Public Provident Fund â€– B84=3 â€– C84=Amount â€– D84=ppf_amount â€– E84=Currency
A85=Public Provident Fund â€– B85=4 â€– C85=Maturity Date â€– D85=ppf_maturity_date â€– E85=Date
A86=Public Provident Fund â€– B86=5 â€– C86=Nominee â€– D86=ppf_nominee â€– E86=Text
A87=Employee Provident/Pension Fund â€– B87=1 â€– C87=UAN â€– D87=epf_uan â€– E87=Text
A88=Employee Provident/Pension Fund â€– B88=2 â€– C88=EPF/Pension Account Number â€– D88=epf_account_no â€– E88=Text
A89=Employee Provident/Pension Fund â€– B89=3 â€– C89=EPF Account Balance â€– D89=epf_balance â€– E89=Currency
A90=Employee Provident/Pension Fund â€– B90=4 â€– C90=EPF Pension Scheme Membership â€– D90=epf_pension_membership â€– E90=Text
A91=Employee Provident/Pension Fund â€– B91=5 â€– C91=Nominee â€– D91=epf_nominee â€– E91=Text
A92=Property Details â€– B92=1 â€– C92=Property Holder Name â€– D92=prop_holder_name â€– E92=Text
A93=Property Details â€– B93=2 â€– C93=Property Account Number â€– D93=prop_account_no â€– E93=Text
A94=Property Details â€– B94=3 â€– C94=Address â€– D94=prop_address â€– E94=Text (multi-line)
A95=Property Details â€– B95=4 â€– C95=Date of Purchase â€– D95=prop_purchase_date â€– E95=Date
A96=Property Details â€– B96=5 â€– C96=Nominee â€– D96=prop_nominee â€– E96=Text
A97=Vehicle Details â€– B97=1 â€– C97=Name and Model No. â€– D97=veh_name_model â€– E97=Text
A98=Vehicle Details â€– B98=2 â€– C98=Registration No. â€– D98=veh_registration_no â€– E98=Text
A99=Vehicle Details â€– B99=3 â€– C99=Purchase Date â€– D99=veh_purchase_date â€– E99=Date
A100=Vehicle Details â€– B100=4 â€– C100=Dealer â€– D100=veh_dealer â€– E100=Text
A101=Vehicle Details â€– B101=5 â€– C101=Owner(s) â€– D101=veh_owners â€– E101=Text
A102=Bonds â€– B102=1 â€– C102=Name â€– D102=bond_name â€– E102=Text
A103=Bonds â€– B103=2 â€– C103=Certificate Number â€– D103=bond_certificate_no â€– E103=Text
A104=Bonds â€– B104=3 â€– C104=Nominee â€– D104=bond_nominee â€– E104=Text
A105=Bonds â€– B105=4 â€– C105=In The Name Of â€– D105=bond_in_name_of â€– E105=Text
A106=Gold and Other Assets â€– B106=1 â€– C106=Details â€– D106=asset_details â€– E106=Text
A107=Gold and Other Assets â€– B107=2 â€– C107=Purchase Date â€– D107=asset_purchase_date â€– E107=Date
A108=Gold and Other Assets â€– B108=3 â€– C108=Amount â€– D108=asset_amount â€– E108=Currency

## SHEET: CREATE_PROSPECT_FORM [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=first_name â€– B2=First Name â€– C2=Text â€– D2=Yes â€– E2=IS â€– F2=Whole record goes for approval
A3=middle_name â€– B3=Middle Name â€– C3=Text â€– D3=No â€– E3=IS
A4=last_name â€– B4=Last Name â€– C4=Text â€– D4=No â€– E4=IS
A5=gender â€– B5=Gender â€– C5=Dropdown â€– D5=No â€– E5=IS â€– G5=Female, Male, Transgender, Others.
A6=date_of_birth â€– B6=Date of Birth â€– C6=Date â€– D6=No â€– E6=IS â€– G6=Cannot be a future date.
A7=pan â€– B7=PAN Number â€– C7=Text â€– D7=No â€– E7=IS â€– G7=Format AAAAA9999A.
A8=contact rows â€– B8=Contact â€– C8=Rows â€– D8=At least 1 mobile â€– E8=IS â€– G8=Contact Type, Mobile No., Is WhatsApp Number.
A9=email rows â€– B9=Email â€– C9=Rows â€– D9=No â€– E9=IS
A10=address rows â€– B10=Address â€– C10=Rows â€– D10=No â€– E10=IS
A11=assigned_to â€– B11=Assigned To â€– C11=User link â€– D11=Yes â€– E11=IS â€– G11=Defaults to the creator.
A12=(submit) â€– B12=Send for Approval â€– C12=Button â€– D12=n/a â€– E12=n/a â€– F12=n/a â€– G12=After final approval the Prospect is created and counts toward the 1500 limit.

## SHEET: GROUP_MEMBER [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=member_tab â€– B2=Group Member tab â€– C2=Tab â€– D2=n/a â€– E2=IS (owner) â€– F2=Yes (add, remove) â€– G2=Same sections as Personal (see DATA_TAB_FIELDS and DATA_TAB_TABLES). Tabs are named Group Member-1, Group Member-2, and so on.
A3=relationship_with_primary â€– B3=Relationship with Primary â€– C3=Text â€– D3=Yes â€– E3=IS (owner) â€– F3=Yes (with Add Group Member) â€– G3=Free text. The member can't be saved without it.
A4=add_member â€– B4=+ Add New Member â€– C4=Button â€– D4=n/a â€– E4=IS (owner) â€– F4=Yes â€– G4=Disabled when the limit is reached.
A5=member_limit â€– B5=Number of members â€– C5=Rule â€– D5=n/a â€– E5=n/a â€– F5=n/a â€– G5=No limit
A6=member_contacts â€– B6=Contact, Email, Address rows â€– C6=Rows â€– D6=At least 1 mobile â€– E6=IS (owner) â€– F6=As per Data tab rules â€– G6=Same limits as the primary (10 contacts, 10 addresses).

## SHEET: CALL_LOG [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=call_id â€– B2=Call ID â€– C2=Auto â€– D2=Yes â€– E2=System â€– F2=n/a
A3=call_type â€– B3=Call Type â€– C3=Select â€– D3=Yes â€– E3=System â€– F3=n/a â€– G3=Inbound, Outbound. Cannot be edited.
A4=client â€– B4=Client â€– C4=Link â€– D4=Yes â€– E4=System â€– F4=n/a â€– G4="Unknown" if the number isn't in DMS.
A5=mobile_number â€– B5=Mobile Number â€– C5=Text â€– D5=Yes â€– E5=System â€– F5=n/a â€– G5=The number dialled or received.
A6=call_datetime â€– B6=Call Date and Time â€– C6=Date-time â€– D6=Yes â€– E6=System â€– F6=n/a â€– G6=Cannot be edited.
A7=call_duration â€– B7=Call Duration â€– C7=Duration â€– D7=Yes â€– E7=System â€– F7=n/a â€– G7=Format HH:MM:SS. Cannot be edited.
A8=status â€– B8=Call Status â€– C8=Select â€– D8=Yes â€– E8=IS (Connected) / System (Not Connected) â€– F8=n/a â€– G8=Connected, Not Connected.
A9=sub_status â€– B9=Call Outcome / Sub Status â€– C9=Select â€– D9=Yes â€– E9=IS (Connected) / see note â€– F9=n/a â€– G9=Values depend on the client stage (DMS_X06).
A10=client_name â€– B10=Client Name â€– C10=Select â€– D10=Yes (Connected) â€– E10=IS â€– F10=n/a â€– G10=Which group member was spoken to.
A11=comment â€– B11=Comment â€– C11=Text â€– D11=Yes â€– E11=IS â€– F11=n/a â€– G11=Mandatory on every saved connect log.
A12=recording â€– B12=Recording â€– C12=File link â€– D12=No â€– E12=System â€– F12=n/a â€– G12=Played from the Call Details panel.
A13=made_by â€– B13=Assigned To / Made By â€– C13=User link â€– D13=Yes â€– E13=System â€– F13=n/a

## SHEET: NOTE [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=title â€– B2=Title â€– C2=Text â€– D2=Yes â€– E2=Creator â€– F2=No â€– G2=As per Frappe
A3=content â€– B3=Content â€– C3=Rich text â€– D3=No â€– E3=Creator â€– F3=No â€– G3=Headings, bold, italic, lists, checklists, alignment, colour, images, tables.
A4=note_type â€– B4=Note Type â€– C4=Select â€– D4=Yes â€– E4=System â€– F4=n/a â€– G4=General or Client Note. Cannot be changed.
A5=client â€– B5=Linked Client â€– C5=Link â€– D5=Client Note only â€– E5=System â€– F5=n/a â€– G5=Set automatically from where it was created.
A6=call_log â€– B6=Linked Call â€– C6=Link â€– D6=Call notes only â€– E6=System â€– F6=n/a â€– G6=Locks the note after save.
A7=created_by, created_on â€– B7=Created By / On â€– C7=User, Date-time â€– D7=Yes â€– E7=System â€– F7=n/a
A8=last_updated_by, last_updated_on â€– B8=Last Updated By / On â€– C8=User, Date-time â€– D8=Yes â€– E8=System â€– F8=n/a
A9=is_pinned â€– B9=Pinned â€– C9=Boolean â€– D9=No â€– E9=Creator â€– F9=No â€– G9=Max 5 on the home screen and 3 per client tab.

## SHEET: TASK [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=title â€– B2=Title â€– C2=Text â€– D2=Yes â€– E2=Creator â€– F2=No
A3=description â€– B3=Description â€– C3=Rich text â€– D3=No â€– E3=Creator â€– F3=No â€– G3=Headings, bold, italic, lists, alignment, links.
A4=priority â€– B4=Priority â€– C4=Select â€– D4=Yes â€– E4=Creator â€– F4=No â€– G4=Low, Medium, High.
A5=assigned_to â€– B5=Assigned To â€– C5=User link â€– D5=Yes â€– E5=Creator â€– F5=No â€– G5=A TL assigns to team members and their direct senior. An IS assigns to other ISs on their team and their TL.
A6=due_date â€– B6=Due Date â€– C6=Date-time â€– D6=No â€– E6=Creator â€– F6=No â€– G6=If past with no action, status becomes Expired.
A7=status â€– B7=Status â€– C7=Select â€– D7=Yes â€– E7=Creator, Assignee (status only) â€– F7=No â€– G7=To-Do, In Progress, Completed, Rejected. Expired is system-set.
A8=remark â€– B8=Remark â€– C8=Text â€– D8=Yes for Completed and Rejected â€– E8=Whoever changes the status â€– F8=No
A9=created_by, last_modified â€– B9=Created By / Last Modified â€– C9=User, Date-time â€– D9=Yes â€– E9=System â€– F9=n/a

## SHEET: EVENT [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=event_type â€– B2=Event Type â€– C2=Select â€– D2=Yes â€– E2=Creator â€– F2=No â€– G2=Follow-up, Video Conference, In-Person Meeting, Internal Meeting, Other.
A3=title â€– B3=Event Title â€– C3=Text â€– D3=Yes â€– E3=Creator â€– F3=No
A4=all_day â€– B4=All Day â€– C4=Boolean â€– D4=No â€– E4=Creator â€– F4=No â€– G4=Hides the time fields when on.
A5=date â€– B5=Date â€– C5=Date â€– D5=Yes â€– E5=Creator â€– F5=No
A6=start_time, end_time â€– B6=Time â€– C6=Time â€– D6=Yes unless All Day â€– E6=Creator â€– F6=No â€– G6=End after start.
A7=notification â€– B7=Notification â€– C7=Select â€– D7=No â€– E7=Creator â€– F7=No â€– G7=Reminder before the event.
A8=attendees â€– B8=Attendees â€– C8=Multi-user â€– D8=No â€– E8=Creator â€– F8=No
A9=description â€– B9=Description â€– C9=Text â€– D9=No â€– E9=Creator â€– F9=No
A10=linked_client â€– B10=Linked With â€– C10=Client link â€– D10=No â€– E10=Creator â€– F10=No â€– G10=Prospect, Lead or Investor.
A11=visibility â€– B11=Visibility â€– C11=Select â€– D11=Yes â€– E11=Creator â€– F11=No â€– G11=Private (default, as shown in Event Details).

## SHEET: DEAL [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=deal_id â€– B2=Deal ID â€– C2=Auto â€– D2=Yes â€– E2=System â€– F2=n/a
A3=investor â€– B3=Investor â€– C3=Link â€– D3=Yes â€– E3=System â€– F3=n/a â€– G3=Set from the investor record.
A4=all_day â€– B4=All Day â€– C4=Boolean â€– D4=No â€– E4=Creator â€– F4=No
A5=deal_date â€– B5=Date â€– C5=Date â€– D5=Yes â€– E5=Creator â€– F5=No â€– G5=When the IS plans to discuss the deal.
A6=start_time, end_time â€– B6=Time â€– C6=Time â€– D6=Yes unless All Day â€– E6=Creator â€– F6=No â€– G6=At least 1 minute between two deals of the same investor.
A7=product_rows â€– B7=Product Details â€– C7=Rows â€– D7=At least 1 complete row â€– E7=Creator â€– F7=No â€– G7=See DEAL_PRODUCT_ROW.
A8=total_amount â€– B8=Total Deal Amount â€– C8=Currency â€– D8=Yes â€– E8=System â€– F8=n/a â€– G8=Sum of row amounts.
A9=status â€– B9=Status â€– C9=Select â€– D9=Yes â€– E9=Creator and seniors â€– F9=No â€– G9=Scheduled, Completed, Rejected, Expired. Expired is system-set.
A10=final_investment_amount â€– B10=Final Investment Amount â€– C10=Currency â€– D10=Yes when Completed â€– E10=Creator and seniors â€– F10=No
A11=remark â€– B11=Remark â€– C11=Text â€– D11=Yes when Completed â€– E11=Creator and seniors â€– F11=No â€– G11=Helper text: "This field is mandatory for completed deals."
A12=created_by, created_on â€– B12=Created By / On â€– C12=User, Date-time â€– D12=Yes â€– E12=System â€– F12=n/a

## SHEET: DEAL_PRODUCT_ROW [visible]
A1=Product â€– B1=Field 1 â€– C1=Field 2 â€– D1=Field 3 â€– E1=Amount
A2=MF Equity / MF Debt / MF SIF / MF Gift City â€– B2=AMC / Fund house â€– C2=Scheme (filtered by AMC) â€– D2=Plan â€– E2=Required
A3=FD â€– B3=Company â€– C3=Tenure â€– D3=n/a â€– E3=Required
A4=NCD â€– B4=Issuer â€– C4=Tenure / Payment frequency â€– D4=n/a â€– E4=Required
A5=RBI Bond â€– B5=n/a â€– C5=n/a â€– D5=n/a â€– E5=Required. Tenure is fixed at 7 years.
A6=Capital Gain Bond â€– B6=n/a â€– C6=n/a â€– D6=n/a â€– E6=Required

## SHEET: APPROVAL_REQUEST [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=request_id â€– B2=Request ID â€– C2=Auto â€– D2=Yes â€– E2=System â€– F2=n/a
A3=category â€– B3=Category â€– C3=Select â€– D3=Yes â€– E3=System â€– F3=n/a â€– G3=Name, Mobile, Email, Delete Mobile/Email, Group Member, New Prospect.
A4=record â€– B4=Record â€– C4=Link â€– D4=Yes â€– E4=System â€– F4=n/a â€– G4=Only one pending request per category per record.
A5=requested_by, requested_on â€– B5=Requested By / On â€– C5=User, Date-time â€– D5=Yes â€– E5=System â€– F5=n/a
A6=old_value, new_value â€– B6=Before / After â€– C6=Text â€– D6=Yes â€– E6=System, approver (new value) â€– F6=n/a â€– G6=An approver's edit replaces the new value for the next level.
A7=current_level â€– B7=Pending At â€– C7=User role â€– D7=Yes â€– E7=System â€– F7=n/a
A8=status â€– B8=Status â€– C8=Select â€– D8=Yes â€– E8=System â€– F8=n/a â€– G8=Pending, Approved, Rejected.
A9=level_history â€– B9=Approval History â€– C9=Rows â€– D9=Yes â€– E9=System â€– F9=n/a â€– G9=Approver, action, time, whether they edited.
A10=rejected_by â€– B10=Rejected By â€– C10=User â€– D10=On rejection â€– E10=System â€– F10=n/a â€– G10=Name and employee ID go to the requester.

## SHEET: TRANSFER [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=transfer_id â€– B2=Transfer ID â€– C2=Auto â€– D2=Yes â€– E2=System â€– F2=n/a
A3=date_time â€– B3=Date and Time â€– C3=Date-time â€– D3=Yes â€– E3=System â€– F3=n/a
A4=from_is â€– B4=From â€– C4=User â€– D4=Yes â€– E4=Admin â€– F4=No
A5=allocations â€– B5=Allocations â€– C5=Rows â€– D5=Yes â€– E5=Admin â€– F5=No â€– G5=Destination IS and count (Prospects, Leads) or Data Code (Investors).
A6=prospect_count, lead_count, investor_count, data_codes â€– B6=Counts â€– C6=Numbers â€– D6=Yes â€– E6=System â€– F6=n/a
A7=moved_by â€– B7=Moved By â€– C7=User â€– D7=Yes â€– E7=System â€– F7=n/a

## SHEET: USER [visible]
A1=Field â€– B1=Label â€– C1=Type â€– D1=Required â€– E1=Who Can Edit â€– F1=Approval Needed â€– G1=Rules / Values
A2=mhf_id â€– B2=MHF ID â€– C2=Text â€– D2=Yes â€– E2=Admin â€– F2=No â€– G2=Login ID, unique.
A3=employee_id â€– B3=Employee ID â€– C3=Text â€– D3=Yes â€– E3=Admin â€– F3=No â€– G3=Shown in rejection notifications.
A4=name â€– B4=Name â€– C4=Text â€– D4=Yes â€– E4=Admin â€– F4=No
A5=role â€– B5=Role â€– C5=Select â€– D5=Yes â€– E5=Admin â€– F5=No â€– G5=IS, TL, VP, President, Admin.
A6=reports_to â€– B6=Reports To â€– C6=User link â€– D6=Yes â€– E6=Admin â€– F6=No â€– G6=Defines the approval chain and visibility.
A7=data_codes â€– B7=Data Codes â€– C7=Links â€– D7=IS only â€– E7=System â€– F7=n/a â€– G7=Issued at profile creation, permanent.
A8=crm_access â€– B8=CRM Access â€– C8=Toggle â€– D8=Yes â€– E8=Admin â€– F8=No â€– G8=Master switch.
A9=custom_message â€– B9=Custom Message Permission â€– C9=Toggle â€– D9=No â€– E9=Admin â€– F9=No â€– G9=Allows free-text WhatsApp and email replies.
A10=availability â€– B10=Availability â€– C10=Select â€– D10=Yes â€– E10=Admin â€– F10=No â€– G10=Present or Absent. Absent approvers are skipped.

