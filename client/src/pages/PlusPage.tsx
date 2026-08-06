import { PageWrapper } from '@/components/PageWrapper';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sparkles, Clock, Repeat, Target } from 'lucide-react';

const exemples = [
  {
    icon: Clock,
    titre: 'Une tâche qui prend trop de temps',
    detail: "Rédiger un devis à la main, recopier les mêmes informations d'un document à l'autre, calculer des métrés.",
  },
  {
    icon: Repeat,
    titre: 'Une tâche qui revient sans arrêt',
    detail: "Relancer les clients qui n'ont pas répondu, réorganiser le planning à chaque imprévu, trier les photos de chantier.",
  },
  {
    icon: Target,
    titre: 'Un problème précis et identifié',
    detail: "Plus le besoin est concret, plus la solution est efficace. Un problème bien décrit devient un module sur mesure.",
  },
];

export default function PlusPage() {
  return (
    <PageWrapper>
      <header className="bg-black/20 backdrop-blur-xl border-b border-white/10 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">++</h1>
            <p className="text-sm text-white/70">
              Ajoutez de nouvelles fonctionnalités à votre application
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 p-6">
        <div className="mx-auto w-full max-w-3xl space-y-6">
          <Card className="bg-black/20 backdrop-blur-xl border border-white/10 text-white hover-elevate">
            <CardHeader className="pb-4">
              <div className="w-16 h-16 rounded-xl bg-black/20 backdrop-blur-md border border-white/10 flex items-center justify-center mb-4">
                <Sparkles className="h-8 w-8 text-violet-400" />
              </div>
              <CardTitle className="text-xl text-white">
                Un problème, une solution
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-white/70">
                Cette application n'est pas figée. Chaque tâche qui fait perdre du temps à
                l'entreprise peut devenir une fonctionnalité intégrée ici.
              </p>
              <p className="text-white/70">
                L'intelligence artificielle permet aujourd'hui de résoudre des problèmes très
                précis, pas seulement des besoins généraux. Si une tâche vous coûte des heures
                chaque semaine, elle peut être automatisée et ajoutée à l'application sous forme
                d'un nouveau module.
              </p>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-3">
            {exemples.map((exemple) => {
              const Icone = exemple.icon;
              return (
                <Card
                  key={exemple.titre}
                  className="bg-black/20 backdrop-blur-xl border border-white/10 text-white hover-elevate"
                >
                  <CardHeader className="pb-3">
                    <div className="w-12 h-12 rounded-xl bg-black/20 backdrop-blur-md border border-white/10 flex items-center justify-center mb-3">
                      <Icone className="h-6 w-6 text-violet-400" />
                    </div>
                    <CardTitle className="text-base text-white">{exemple.titre}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-white/70">{exemple.detail}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="bg-black/20 backdrop-blur-xl border border-white/10 text-white">
            <CardContent className="py-6">
              <p className="text-white/70">
                <span className="font-medium text-white">Comment procéder ?</span> Notez le
                problème tel que vous le vivez au quotidien : ce que vous faites, combien de temps
                cela prend, et ce qui vous ralentit. Ce sont ces détails qui permettent de
                construire la bonne fonctionnalité.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </PageWrapper>
  );
}
