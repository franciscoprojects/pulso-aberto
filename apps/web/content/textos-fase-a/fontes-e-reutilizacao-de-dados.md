# Fontes e reutilização de dados

## De onde vêm os dados
Os dados sobre propostas e votações vêm dos **dados abertos da Assembleia da República** (https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx), obtidos automaticamente e atualizados diariamente. Última atualização: {{DATA_CONSULTA_AR}}.

## Condição de reutilização e como a cumprimos
Segundo a página de dados abertos do Parlamento, os dados podem ser reutilizados por qualquer pessoa ou entidade, **devendo ser indicada a fonte (Assembleia da República)**. Por isso:
- Cada página com dados oficiais indica: «Fonte: Assembleia da República, dados abertos. Consultado em {{DATA_CONSULTA_AR}}.»
- Cada proposta tem uma ligação para o registo oficial no parlamento.pt.
- Não alteramos o sentido da informação. Quando resumimos ou classificamos (por exemplo, o "estado" da proposta), dizemos que é uma leitura nossa e explicamos a regra em «Metodologia dos dados».
- Os documentos oficiais das propostas (os que a Assembleia publica ligados a cada iniciativa) são lidos por um programa, que copia um trecho curto, sem alterações, para a página da proposta, com a indicação da fonte e a ligação para o documento completo. Não guardamos nem republicamos os documentos.
- Não usamos o símbolo da Assembleia da República nem sugerimos qualquer afiliação.


## Ficheiros que o site usa
Para a pesquisa e os filtros funcionarem, o site carrega o ficheiro `/indice.json`, com uma linha por proposta. É o mesmo ficheiro que qualquer pessoa pode abrir. Não é uma interface (API) oficial: o formato pode mudar sem aviso e não garantimos que esteja sempre disponível. Os campos são, em abreviatura:
- `id`: identificador da proposta no site; `t`: tipo; `n`: número; `ti`: título.
- `m`: fase em que está (leitura nossa, ver «Metodologia dos dados»); `d`: decisão, quando existe.
- `a`: proponentes (grupos parlamentares ou outra entidade); `c`: comissão, quando existe.
- `e`: data de entrada; `u`: data da última fase; `v`: data da votação.
- `p`: posição de cada partido na votação (a favor, contra ou abstenção).
Quem reutilizar estes dados deve indicar a fonte (Assembleia da República) e deve ter em conta que o estado e a fase são uma leitura nossa; o registo oficial prevalece. As últimas 50 propostas com movimento também estão num feed Atom em `/feed.xml`.

## Erros
Se encontrar um erro, escreva para {{EMAIL_CONTACTO}} indicando a proposta. Corrigimos e registamos a correção em «Versão e alterações» quando relevante.
