/**
 * Bundled sample dataset: deterministic, clearly labeled sample data.
 * Contains deliberate messiness (whitespace, duplicates, empty rows,
 * bad emails/dates, N/A values, a multi-line cell, a leading-zero id)
 * so every quality rule has something to find. Never presented as real data.
 */
export const SAMPLE_CSV = `name,email,signup date,country,amount,notes\nAli Khan,ali@example.com,2024-01-05,PK,1200.50,  urgent\nSara  Ali,sara@example.com,05/02/2024,PK,980,needs review\nsara ali,not-an-email,2024-13-40,PK,N/A,\nOmar,omar@example.com,2024/03/10,AE,"2,300.00",vip\nOmar,omar@example.com,2024/03/10,AE,"2,300.00",vip\nFatima,fatima@example.com,2024-04-01,SA,450,"multi\nline note"\n,,,,,\nYusuf,yusuf@@example,2024-05-17,PK,007,leading zero id\n`;
