// Հայկական հեռախոսահամարի դաշտ. «+374»-ը ֆիքսված է, գրվում են միայն 8 թիվ։
// value / onChange-ը աշխատում են ամբողջական համարով («+374 91 123456»),
// ուստի ծնող կոմպոնենտներում ամեն ինչ մնում է նույնը։

// Ցանկացած գրառումից (+374..., 00374..., 0XX...) վերցնում ենք 8 թվանոց մասը
export function nationalDigits(value = '') {
  let d = String(value).replace(/\D/g, '');
  if (d.startsWith('00374')) d = d.slice(5);
  else if (d.startsWith('374') && d.length > 8) d = d.slice(3);
  d = d.replace(/^0+/, '');
  return d.slice(0, 8);
}

const formatNational = (d) => (d.length > 2 ? `${d.slice(0, 2)} ${d.slice(2)}` : d);
const toFull = (d) => (d ? `+374 ${formatNational(d)}` : '');

// Դաշտի սեփական արժեքը միշտ «+374 »-ով է սկսվում (նաև կիսատ գրելիս՝ «+374 9»),
// ուստի պարզապես հանում ենք նախածանցը։ Այլ տեսքի արժեքը (օր.՝ հին համար բազայից)
// մշակում ենք nationalDigits-ով
const valueDigits = (value = '') =>
  String(value).startsWith('+374 ') ? String(value).slice(5).replace(/\D/g, '').slice(0, 8) : nationalDigits(value);

export default function PhoneInput({ value, onChange, ...rest }) {
  const emit = (d) => onChange({ target: { value: toFull(d) } });

  return (
    <div className="phone-input">
      <span className="phone-prefix" aria-hidden>
        +374
      </span>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="XX XXXXXX"
        {...rest}
        value={formatNational(valueDigits(value))}
        // գրելիս թողնում ենք միայն թվերը և առավելագույնը 8-ը.
        // 9-ից ավելի թիվ գալիս է միայն autofill-ից (+374...), դա մշակում ենք ամբողջական համարի պես
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, '');
          emit(d.length > 9 ? nationalDigits(d) : d.replace(/^0+/, '').slice(0, 8));
        }}
        // տեղադրելիս (paste) ընդունում ենք նաև +374 / 0-ով սկսվող ամբողջական համարը
        onPaste={(e) => {
          e.preventDefault();
          emit(nationalDigits(e.clipboardData.getData('text')));
        }}
      />
    </div>
  );
}
