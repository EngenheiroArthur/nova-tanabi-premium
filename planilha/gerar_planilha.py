import json
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.formatting.rule import ColorScaleRule, CellIsRule, FormulaRule
from openpyxl.worksheet.datavalidation import DataValidation

hist=json.load(open('../engine/test/hist-1-3839.json'))
extra={3840:("27/11/2026",[1,2,5,6,7,8,9,12,13,14,15,17,18,23,25]),
       3841:("29/11/2026",[3,4,5,8,10,12,13,14,16,17,18,21,22,23,25]),
       3842:("30/11/2026",[3,4,6,8,9,10,12,13,14,15,18,20,21,23,24]),
       3843:("01/12/2026",[2,3,4,5,6,7,8,9,10,11,13,16,21,24,25])}
dates={3837:"24/11/2026",3838:"25/11/2026",3839:"26/11/2026"}
rows=[(i+1,dates.get(i+1,""),d) for i,d in enumerate(hist)]+[(c,v[0],v[1]) for c,v in sorted(extra.items())]
assert len(rows)==3843
LAST=4600  # linhas preparadas
G='1F5E3B'; GOLD='E8B53C'
H=Font(bold=True,color='FFFFFF'); HF=PatternFill('solid',fgColor=G)
IN=PatternFill('solid',fgColor='FFF4D6'); TF=Font(bold=True,size=16,color=G)
ctr=Alignment(horizontal='center',vertical='center',wrap_text=True)
wb=Workbook()

# ---------- Grupos ----------
gs=wb.active; gs.title='Grupos'
groups=[('Pares',[n for n in range(1,26) if n%2==0]),
 ('Primos',[2,3,5,7,11,13,17,19,23]),
 ('Moldura',[1,2,3,4,5,6,10,11,15,16,20,21,22,23,24,25]),
 ('Fibonacci',[1,2,3,5,8,13,21]),
 ('Múltiplos de 3',[3,6,9,12,15,18,21,24]),
 ('Baixas 01-13',list(range(1,14)))]+\
 [(f'Linha {k}',list(range(5*k-4,5*k+1))) for k in range(1,6)]+\
 [(f'Coluna {k}',list(range(k,26,5))) for k in range(1,6)]
gs['A1']='Grupos de dezenas (1 = a dezena faz parte do grupo). Pode editar ou criar grupos novos.'; gs['A1'].font=Font(bold=True,color=G)
gs.cell(2,1,'Grupo').font=H; gs.cell(2,1).fill=HF
for n in range(1,26):
    c=gs.cell(2,n+1,n); c.font=H; c.fill=HF; c.alignment=ctr; gs.column_dimensions[L(n+1)].width=4
gs.column_dimensions['A'].width=18
GROW={}
for i,(nm,ds) in enumerate(groups):
    r=3+i; GROW[nm]=r; gs.cell(r,1,nm)
    for n in range(1,26): gs.cell(r,n+1,1 if n in ds else 0).alignment=ctr

# ---------- Resultados ----------
ws=wb.create_sheet('Resultados',0)
IND0=18  # coluna R = dezena 1
def ind(n): return L(IND0+n-1)
stats=['Pares','Ímpares','Primos','Moldura','Fibonacci','Múltiplos de 3','Baixas 01-13','Soma','Repetidas','Seq. (pares seguidos)','Amplitude']+[f'Linha {k}' for k in range(1,6)]+[f'Coluna {k}' for k in range(1,6)]
ST0=IND0+25
SC={nm:L(ST0+i) for i,nm in enumerate(stats)}
SEEN0=ST0+len(stats); CNT=SEEN0+25; CLO=CNT+1; CNO=CNT+2
SEENA0=CNO+1; CNTA=SEENA0+25; CLOA=CNTA+1; CNOA=CNTA+2; HIT=CNOA+1
hdr=['Concurso','Data']+[f'B{k}' for k in range(1,16)]+[f'D{n:02d}' for n in range(1,26)]+stats+\
    [f'C{n:02d}' for n in range(1,26)]+['Ciclo: já saíram','Ciclo fechou','Ciclo nº']+\
    [f'A{n:02d}' for n in range(1,26)]+['Ausentes: já faltaram','Ciclo ausentes fechou','Ciclo ausentes nº','Acertos do jogo em teste']
for j,h in enumerate(hdr,1):
    c=ws.cell(1,j,h); c.font=H; c.fill=HF; c.alignment=ctr
ws.row_dimensions[1].height=42
ws.freeze_panes='C2'
ws.column_dimensions['A'].width=9; ws.column_dimensions['B'].width=11
for j in range(3,len(hdr)+1): ws.column_dimensions[L(j)].width=5
for nm in stats: ws.column_dimensions[SC[nm]].width=8
for c in (CNT,CLO,CNO,CNTA,CLOA,CNOA,HIT): ws.column_dimensions[L(c)].width=10
for r in range(2,LAST+1):
    if r-2<len(rows):
        c,d,ds=rows[r-2]; ws.cell(r,1,c); ws.cell(r,2,d)
        for k,n in enumerate(ds): ws.cell(r,3+k,n)
    A=f'$A{r}'; e=f'{A}=""'
    for n in range(1,26):
        ws.cell(r,IND0+n-1,f'=IF({e},"",--(COUNTIF($C{r}:$Q{r},{n})>0))')
    rng=f'${ind(1)}{r}:${ind(25)}{r}'
    def grp(nm): g=GROW[nm]; return f'SUMPRODUCT({rng},Grupos!$B${g}:$Z${g})'
    f={'Pares':grp('Pares'),'Ímpares':f'15-{grp("Pares")}','Primos':grp('Primos'),'Moldura':grp('Moldura'),
       'Fibonacci':grp('Fibonacci'),'Múltiplos de 3':grp('Múltiplos de 3'),'Baixas 01-13':grp('Baixas 01-13'),
       'Soma':f'SUM($C{r}:$Q{r})',
       'Repetidas':('""' if r==2 else f'SUMPRODUCT({rng},${ind(1)}{r-1}:${ind(25)}{r-1})'),
       'Seq. (pares seguidos)':f'SUMPRODUCT(${ind(1)}{r}:${ind(24)}{r},${ind(2)}{r}:${ind(25)}{r})',
       'Amplitude':f'MAX($C{r}:$Q{r})-MIN($C{r}:$Q{r})'}
    for k in range(1,6): f[f'Linha {k}']=grp(f'Linha {k}'); f[f'Coluna {k}']=grp(f'Coluna {k}')
    for nm in stats: ws[f'{SC[nm]}{r}']=f'=IF({e},"",{f[nm]})'
    for n in range(1,26):
        i=ind(n)
        if r==2:
            ws.cell(r,SEEN0+n-1,f'=IF({e},"",{i}{r})'); ws.cell(r,SEENA0+n-1,f'=IF({e},"",1-{i}{r})')
        else:
            s=L(SEEN0+n-1); sa=L(SEENA0+n-1)
            ws.cell(r,SEEN0+n-1,f'=IF({e},"",IF(${L(CLO)}{r-1}=1,{i}{r},MAX({s}{r-1},{i}{r})))')
            ws.cell(r,SEENA0+n-1,f'=IF({e},"",IF(${L(CLOA)}{r-1}=1,1-{i}{r},MAX({sa}{r-1},1-{i}{r})))')
    ws.cell(r,CNT,f'=IF({e},"",SUM({L(SEEN0)}{r}:{L(SEEN0+24)}{r}))')
    ws.cell(r,CLO,f'=IF({e},"",--({L(CNT)}{r}=25))')
    ws.cell(r,CNO,f'=IF({e},"",1)' if r==2 else f'=IF({e},"",{L(CNO)}{r-1}+{L(CLO)}{r-1})')
    ws.cell(r,CNTA,f'=IF({e},"",SUM({L(SEENA0)}{r}:{L(SEENA0+24)}{r}))')
    ws.cell(r,CLOA,f'=IF({e},"",--({L(CNTA)}{r}=25))')
    ws.cell(r,CNOA,f'=IF({e},"",1)' if r==2 else f'=IF({e},"",{L(CNOA)}{r-1}+{L(CLOA)}{r-1})')
    ws.cell(r,HIT,f'=IF({e},"",SUMPRODUCT({rng},Acertos!$C$22:$AA$22))')
# agrupar colunas auxiliares
ws.column_dimensions.group(L(IND0),L(IND0+24),outline_level=1,hidden=True)
ws.column_dimensions.group(L(SEEN0),L(SEEN0+24),outline_level=1,hidden=True)
ws.column_dimensions.group(L(SEENA0),L(SEENA0+24),outline_level=1,hidden=True)

RA=f'Resultados!$A$2:$A${LAST}'
IND=f'Resultados!${ind(1)}$2:${ind(25)}${LAST}'
def col(c): return f'Resultados!${c}$2:${c}${LAST}'
def rowat(c): return f'INDEX({col(c)},$C$5)'

# ---------- Painel ----------
p=wb.create_sheet('Painel',0)
p['B1']='Planilha Nova Tanabi · Painel das dezenas'; p['B1'].font=TF
p['B3']='Concurso de referência'; p['C3']='=MAX(Resultados!$A:$A)'
p['D3']='Deixe a fórmula para usar o último concurso, ou digite um número para estudar um concurso antigo.'
p['B4']='Janela (últimos N concursos)'; p['C4']=15
p['B5']='Linha do concurso (automático)'; p['C5']=f'=MATCH($C$3,{RA},0)'
p['B6']='Próximo concurso (alvo)'; p['C6']='=$C$3+1'
for c in ('C3','C4'): p[c].fill=IN
for r in range(3,7): p[f'B{r}'].font=Font(bold=True)
p['F3']='Ciclo das dezenas nº'; p['G3']=f'={rowat(L(CNO))}'
p['F4']='Concursos neste ciclo'; p['G4']=f'=COUNTIFS({col(L(CNO))},$G$3,{RA},"<="&$C$3)'
p['F5']='Faltam sair'
def faltam(colnum,clo):
    parts=",".join(f'IF(${colnum}${8+n}=1,"{n:02d} ","")' for n in range(1,26))
    return f'=IF(INDEX(Resultados!${clo}$2:${clo}${LAST},$C$5)=1,"ciclo fechou neste concurso",TRIM(CONCATENATE({parts})))'
p['G5']=faltam('I',L(CLO))
p['F6']='Faltam ficar ausentes'
p['G6']=faltam('J',L(CLOA))
for r in range(3,7): p[f'F{r}'].font=Font(bold=True)
heads=['Dezena','Vezes que saiu (total)','% do total','Saiu nos últimos N','Atraso (concursos sem sair)','Saindo seguidas','Saiu no concurso de referência','Falta no ciclo','Falta no ciclo das ausentes']
for j,h in enumerate(heads):
    c=p.cell(8,2+j,h); c.font=H; c.fill=HF; c.alignment=ctr
p.row_dimensions[8].height=48
for n in range(1,26):
    r=8+n; I=f'INDEX({IND},0,{n})'
    p.cell(r,2,n).number_format='00'; p.cell(r,2).alignment=ctr; p.cell(r,2).font=Font(bold=True)
    p.cell(r,3,f'=SUMIFS({I},{RA},"<="&$C$3)')
    p.cell(r,4,f'=C{r}/COUNTIFS({RA},"<="&$C$3)').number_format='0.0%'
    p.cell(r,5,f'=SUMIFS({I},{RA},">"&($C$3-$C$4),{RA},"<="&$C$3)')
    p.cell(r,6,f'=$C$3-IFERROR(LOOKUP(2,1/(({I}=1)*({RA}<=$C$3)),{RA}),0)')
    p.cell(r,8,f'=INDEX({I},$C$5)')
    p.cell(r,7,f'=IF(H{r}=0,0,$C$3-IFERROR(LOOKUP(2,1/(({I}=0)*({RA}<=$C$3)),{RA}),0))')
    p.cell(r,9,f'=IF(INDEX({col(L(CLO))},$C$5)=1,1,1-INDEX(Resultados!${L(SEEN0+n-1)}$2:${L(SEEN0+n-1)}${LAST},$C$5))')
    p.cell(r,10,f'=IF(INDEX({col(L(CLOA))},$C$5)=1,1,1-INDEX(Resultados!${L(SEENA0+n-1)}$2:${L(SEENA0+n-1)}${LAST},$C$5))')
    for j in range(3,11): p.cell(r,j).alignment=ctr
p.column_dimensions['A'].width=2; p.column_dimensions['B'].width=30
for c in 'CDEFGHIJ': p.column_dimensions[c].width=13
p.column_dimensions['F'].width=24; p.column_dimensions['G'].width=16
p.conditional_formatting.add('E9:E33',ColorScaleRule(start_type='min',start_color='FFFFFF',end_type='max',end_color='63BE7B'))
p.conditional_formatting.add('F9:F33',ColorScaleRule(start_type='min',start_color='FFFFFF',end_type='max',end_color='F8696B'))
for rg in ('H9:H33','I9:I33','J9:J33'):
    p.conditional_formatting.add(rg,CellIsRule(operator='equal',formula=['1'],fill=PatternFill('solid',fgColor=GOLD)))
p.freeze_panes='B9'

# ---------- Parâmetros ----------
q=wb.create_sheet('Parâmetros',1)
q['B1']='Parâmetros dos sorteios'; q['B1'].font=TF
q['B2']='Usa o concurso de referência e a janela N do Painel. Preencha Filtro mín/máx para ver quantas vezes a faixa teria passado.'
q['B3']='Janela da taxa de acerto (concursos)'; q['D3']=50; q['D3'].fill=IN; q['B3'].font=Font(bold=True)
hh=['Medida','No concurso de referência','Média últimos N','Mínimo últimos N','Máximo últimos N','Filtro mín','Filtro máx','Passou (janela)','No concurso de referência passa?']
for j,h in enumerate(hh):
    c=q.cell(5,2+j,h); c.font=H; c.fill=HF; c.alignment=ctr
q.row_dimensions[5].height=48
dflt={'Pares':(6,9),'Ímpares':(7,9),'Primos':(4,7),'Moldura':(8,12),'Fibonacci':(2,6),'Múltiplos de 3':(3,7),'Baixas 01-13':(6,10),'Soma':(167,220),'Repetidas':(8,11),'Seq. (pares seguidos)':(2,8),'Amplitude':(22,24)}
for k in range(1,6): dflt[f'Linha {k}']=(1,5); dflt[f'Coluna {k}']=(1,5)
W='Painel!$C$3'; N='Painel!$C$4'
for i,nm in enumerate(stats):
    r=6+i; C=col(SC[nm])
    q.cell(r,2,nm).font=Font(bold=True)
    q.cell(r,3,f'=INDEX({C},Painel!$C$5)')
    q.cell(r,4,f'=AVERAGEIFS({C},{RA},">"&({W}-{N}),{RA},"<="&{W})').number_format='0.0'
    q.cell(r,5,f'=_xlfn.MINIFS({C},{RA},">"&({W}-{N}),{RA},"<="&{W})')
    q.cell(r,6,f'=_xlfn.MAXIFS({C},{RA},">"&({W}-{N}),{RA},"<="&{W})')
    a,b=dflt[nm]; q.cell(r,7,a).fill=IN; q.cell(r,8,b).fill=IN
    q.cell(r,9,f'=COUNTIFS({C},">="&G{r},{C},"<="&H{r},{RA},">"&({W}-$D$3),{RA},"<="&{W})/COUNTIFS({RA},">"&({W}-$D$3),{RA},"<="&{W})').number_format='0%'
    q.cell(r,10,f'=IF(AND(C{r}>=G{r},C{r}<=H{r}),"sim","não")')
    for j in range(3,11): q.cell(r,j).alignment=ctr
q.column_dimensions['A'].width=2; q.column_dimensions['B'].width=24
for c in 'CDEFGHIJ': q.column_dimensions[c].width=13
q.conditional_formatting.add(f'J6:J{5+len(stats)}',CellIsRule(operator='equal',formula=['"não"'],fill=PatternFill('solid',fgColor='F4CCCC')))
q.conditional_formatting.add(f'I6:I{5+len(stats)}',ColorScaleRule(start_type='num',start_value=0.5,start_color='F8696B',end_type='num',end_value=1,end_color='63BE7B'))

# ---------- Acertos ----------
t=wb.create_sheet('Acertos',2)
t['B1']='Acertos no histórico'; t['B1'].font=TF
t['B2']='Faixas de quantas vezes um jogo de 15 dezenas acerta 5, 6 ... 15 pontos contra todos os sorteios anteriores. Base medida num concurso e escalada para o alvo.'
t['B4']='Concurso-base'; t['C4']=2943; t['C4'].fill=IN
t['B5']='Concurso alvo'; t['C5']='=Painel!$C$6'
for r in (4,5): t[f'B{r}'].font=Font(bold=True)
th=['Acertos','Mín base','Máx base','% mín','% máx','Mín alvo','Máx alvo','Jogo em teste','Dentro da faixa?']
for j,h in enumerate(th):
    c=t.cell(7,2+j,h); c.font=H; c.fill=HF; c.alignment=ctr
base=[(5,1,5),(6,37,59),(7,238,283),(8,614,743),(9,898,996),(10,637,719),(11,237,285),(12,36,58),(13,1,8),(14,0,0),(15,0,0)]
for i,(k,a,b) in enumerate(base):
    r=8+i; t.cell(r,2,k).font=Font(bold=True)
    t.cell(r,3,a).fill=IN; t.cell(r,4,b).fill=IN
    t.cell(r,5,f'=C{r}/$C$4').number_format='0.000%'; t.cell(r,6,f'=D{r}/$C$4').number_format='0.000%'
    t.cell(r,7,f'=ROUND(E{r}*$C$5,0)'); t.cell(r,8,f'=ROUND(F{r}*$C$5,0)')
    t.cell(r,9,f'=COUNTIFS({col(L(HIT))},{k},{RA},"<="&Painel!$C$3)')
    t.cell(r,10,f'=IF(COUNT($C$21:$Q$21)<15,"",IF(AND(I{r}>=ROUND(E{r}*(Painel!$C$3),0),I{r}<=ROUND(F{r}*(Painel!$C$3),0)),"sim","não"))')
    for j in range(2,11): t.cell(r,j).alignment=ctr
t['B20']='Jogo em teste: digite 15 dezenas'; t['B20'].font=Font(bold=True)
t['B21']='Dezenas'
for k in range(15): t.cell(21,3+k).fill=IN; t.cell(21,3+k).alignment=ctr
for k,n in enumerate([1,2,3,5,7,9,10,12,13,14,17,19,20,22,25]): t.cell(21,3+k,n)
t['B22']='Máscara (automático)'
for n in range(1,26): t.cell(22,2+n,f'=--(COUNTIF($C$21:$Q$21,{n})>0)').alignment=ctr
t['B23']='A coluna "Jogo em teste" conta, até o concurso de referência, quantos sorteios esse jogo acertaria com 5, 6 ... 15 pontos. "Dentro da faixa?" compara com a faixa escalada para o concurso de referência.'
t.column_dimensions['A'].width=2; t.column_dimensions['B'].width=26
for j in range(3,28): t.column_dimensions[L(j)].width=8
for c in 'EFGHIJ': t.column_dimensions[c].width=11
t.conditional_formatting.add('J8:J18',CellIsRule(operator='equal',formula=['"não"'],fill=PatternFill('solid',fgColor='F4CCCC')))

# ---------- Amigas ----------
am=wb.create_sheet('Amigas',3)
am['B1']='Dezenas amigas (duques)'; am['B1'].font=TF
am['B2']='Quantas vezes cada par saiu junto na janela abaixo, até o concurso de referência.'
am['B3']='Janela (concursos)'; am['C3']=15; am['C3'].fill=IN; am['B3'].font=Font(bold=True)
for j,h in enumerate(['Posição','Dezena','Dezena','Vezes juntas']):
    c=am.cell(5,2+j,h); c.font=H; c.fill=HF; c.alignment=ctr
for j,h in enumerate(['Dez. 1','Dez. 2','Vezes','Chave']):
    c=am.cell(5,9+j,h); c.font=H; c.fill=HF; c.alignment=ctr
idx=0
win=f'ISNUMBER({RA})*({RA}>Painel!$C$3-$C$3)*({RA}<=Painel!$C$3)'
for i in range(1,26):
    for j in range(i+1,26):
        idx+=1; r=5+idx
        am.cell(r,9,i); am.cell(r,10,j)
        am.cell(r,11,f'=SUMPRODUCT({win}*(INDEX({IND},0,{i})=1)*(INDEX({IND},0,{j})=1))')
        am.cell(r,12,f'=K{r}+{301-idx}/1000')
for k in range(1,26):
    r=5+k; am.cell(r,2,k)
    am.cell(r,3,f'=INDEX($I$6:$I$305,MATCH(LARGE($L$6:$L$305,B{r}),$L$6:$L$305,0))').number_format='00'
    am.cell(r,4,f'=INDEX($J$6:$J$305,MATCH(LARGE($L$6:$L$305,B{r}),$L$6:$L$305,0))').number_format='00'
    am.cell(r,5,f'=INDEX($K$6:$K$305,MATCH(LARGE($L$6:$L$305,B{r}),$L$6:$L$305,0))')
    for c in range(2,6): am.cell(r,c).alignment=ctr
am.column_dimensions['A'].width=2; am.column_dimensions['B'].width=18
am.column_dimensions.group('I','L',outline_level=1,hidden=False)

# ---------- Como usar ----------
u=wb.create_sheet('Como usar',0)
u['B1']='Planilha Nova Tanabi'; u['B1'].font=Font(bold=True,size=20,color=G)
txt=['Planilha própria da Lotérica Nova Tanabi, feita do zero com os resultados oficiais da Lotofácil (concursos 1 a 3843, até 01/12/2026).',
'',
'Como lançar um resultado novo',
'1. Na aba Resultados, vá até a primeira linha vazia (há linhas prontas até a 4600).',
'2. Digite o número do concurso, a data e as 15 dezenas nas colunas B1 a B15.',
'3. Tudo se recalcula sozinho: Painel, Parâmetros, Acertos e Amigas passam a usar o novo concurso.',
'',
'Abas',
'Painel: frequência, presença nos últimos N, atraso, sequência e ciclos (dezenas e ausentes) de cada dezena.',
'Parâmetros: pares, ímpares, primos, moldura, Fibonacci, múltiplos de 3, soma, repetidas, sequência, amplitude, linhas e colunas, com taxa de acerto das faixas.',
'Acertos: faixas de acertos no histórico (concurso-base escalado para o alvo) e teste de um jogo.',
'Amigas: os 25 pares de dezenas que mais saíram juntos na janela escolhida.',
'Grupos: os grupos de dezenas usados nos parâmetros; podem ser editados.',
'',
'Para estudar um concurso antigo, digite o número dele em Painel > Concurso de referência. Para voltar, digite =MAX(Resultados!A:A).',
'Células em amarelo claro são campos para preencher.',
'Os filtros reduzem a quantidade de jogos; não mudam a chance de cada jogo (1 em 3.268.760 para 15 pontos).',
'Colunas auxiliares da aba Resultados ficam agrupadas (botão + no topo) e não devem ser apagadas.']
for i,s in enumerate(txt):
    c=u.cell(3+i,2,s)
    if s in ('Como lançar um resultado novo','Abas'): c.font=Font(bold=True,size=13,color=G)
u.column_dimensions['B'].width=140
wb.active=1
wb.calculation.fullCalcOnLoad=True
wb.save('Planilha Nova Tanabi.xlsx')
print('ok')
