import { Link } from "react-router-dom";

// RASCUNHO: textos para revisão jurídica antes de publicar.
// Preencha os campos entre colchetes com os dados reais da empresa.

const wrap = "min-h-screen bg-[#07090E] font-sans text-white/80 p-6";
const box = "max-w-2xl mx-auto space-y-4 rounded-2xl border border-white/10 bg-[#0c0f17] p-6 text-sm leading-relaxed";

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={wrap}>
      <div className={box}>
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-amber-400">{title}</h1>
          <Link to="/cadastro" className="text-xs text-amber-300 underline">Voltar ao cadastro</Link>
        </div>
        <p className="text-[11px] text-red-300">RASCUNHO: não publicar antes da revisão jurídica.</p>
        {children}
      </div>
    </div>
  );
}

export function Termos() {
  return (
    <Shell title="Termos de uso do Beep">
      <p>Ao criar uma conta você concorda com estes termos. Eles tratam do uso do aplicativo do Beep na TV, no celular e no site.</p>
      <p><b>1. Conta.</b> Você é responsável pela senha e pelas informações que fornece. Informe dados verdadeiros.</p>
      <p><b>2. Localização.</b> A cidade informada no cadastro é usada para mostrar emissoras e conteúdos da sua região. A posição GPS, quando você permitir, é usada apenas para preencher ou confirmar a cidade.</p>
      <p><b>3. Uso adequado.</b> Não use o Beep para atividades ilegais, nem tente acessar contas ou dados de outras pessoas.</p>
      <p><b>4. Alterações.</b> Estes termos podem mudar. Avisaremos no site ou no aplicativo.</p>
      <p><b>5. Contato.</b> [e-mail de contato]. Empresa responsável: [razão social, CNPJ e endereço].</p>
    </Shell>
  );
}

export function Privacidade() {
  return (
    <Shell title="Aviso de privacidade do Beep">
      <p>Este aviso explica quais dados tratamos, para quê e quais são os seus direitos, conforme a Lei Geral de Proteção de Dados (LGPD).</p>
      <p><b>Dados que coletamos.</b> E-mail e senha (a senha é guardada apenas como código irreversível). Cidade e UF informadas. Posição GPS e a precisão, somente se você permitir.</p>
      <p><b>Para quê.</b> Criar e manter sua conta, mostrar conteúdo da sua região e permitir a entrada no app e no site.</p>
      <p><b>Medição de audiência.</b> Quando a TV está com o Beep, enviamos uma amostra anônima, sem nome, sem conta e sem o e-mail, com a emissora em exibição. Você pode desligar essa medição em Configurações da TV.</p>
      <p><b>Base legal.</b> [a definir com o jurídico para cada finalidade, incluindo o consentimento quando for o caso].</p>
      <p><b>Compartilhamento.</b> [a definir: lista de operadores, como hospedagem e serviços de envio de e-mail].</p>
      <p><b>Prazo de guarda.</b> [a definir].</p>
      <p><b>Seus direitos.</b> Confirmar o tratamento, acessar, corrigir, pedir a exclusão e retirar o consentimento. Para isso, escreva para [e-mail do encarregado de dados].</p>
    </Shell>
  );
}
