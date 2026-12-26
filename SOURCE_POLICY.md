# Non-Negotiable Source Policy

1. **Primary Sources Only**: Competition facts, syllabi, regulations, dates, question papers, and official answer keys must originate exclusively from official primary sources (organizing committees, official national selection authorities, official guidelines).
2. **Prohibited Sources**: Unofficial question banks, coaching sites as authoritative sources, unverified answer keys, AI-generated rules, invented dates/eligibility criteria/syllabi, and scraped copyrighted material.
3. **Required Metadata per Source**:
   - Original title
   - Publisher
   - Original `https://` source URL (validated; never invented)
   - Competition code (`IOI`, `IPhO`, `IMO`, `IOAI`, `ISEF`, or custom)
   - Year (when applicable)
   - Publication date (if available)
   - Last verified date
   - Verification status (`official`, `needs_verification`, `rejected`)
   - Copyright / usage classification
4. **Separation Rule**: Generated numerical variants are stored separately from official PYQs and are strictly barred from being labeled official.
5. **Audit Trail**: Every verification status change records an entry in `source_verification_history` (locally and in PostgreSQL).
6. **Zero Fabrication**: Where an official source cannot be verified, mark the information unavailable rather than guessing or inserting placeholder URLs.
