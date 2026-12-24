/** Só aceita caminho deste site: um link não pode mandar a pessoa para outro endereço depois do login. */
export const destinoSeguro = (v: string | null | undefined, padrao = "/dashboard") => (v && /^\/(?![/\\])[\w\-/?=&%.]*$/.test(v) && !v.startsWith("/login") ? v : padrao)
