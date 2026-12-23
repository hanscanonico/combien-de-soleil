// What a buyer is told: on the page before paying, and again on the last page of the paid file, which is the written confirmation of the order.
// The seller's name, address and mediator come from the server's state folder; none of it is written in this repository.
export const euros = cents => (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0 });

export function terms({ prix, vendeur: v }) {
  return [
    ['Le vendeur', `${v.nom}, ${v.adresse}. SIRET ${v.siret}. ${v.courriel}, ${v.telephone}. Hébergement du site : ${v.hebergeur}.`],
    ['Ce que vous achetez', 'Un dossier d’ensoleillement au format PDF, calculé pour le lieu choisi. Le spécimen gratuit montre tout son contenu avant l’achat. C’est un calcul fait sur des données publiques, avec les limites écrites dans le dossier ; ce n’est pas un constat d’expert.'],
    ['Le prix', `${euros(prix)}, tout compris. ${v.tva}. Un paiement vaut pour un lieu, autant de fois que vous voulez. Un lien, à la dernière page du dossier, permet de le refaire plus tard ou sur un autre appareil.`],
    ['Le paiement et la livraison', 'Le paiement se fait chez Stripe, qui ne sait pas quel lieu vous étudiez. Le dossier est disponible dès que le paiement est confirmé : votre appareil l’écrit, rien n’est envoyé.'],
    ['Le droit de rétractation', 'Un achat à distance peut être annulé pendant quatorze jours. Ce droit ne s’applique plus à un contenu numérique fourni tout de suite, quand l’acheteur l’a demandé et a renoncé à ce droit (code de la consommation, article L221-28). C’est ce que vous acceptez en cochant la case avant de payer.'],
    ['En cas de problème', `Écrivez à ${v.courriel}. La garantie légale de conformité s’applique : un dossier qui ne correspond pas à ce qui est décrit ici est refait ou remboursé. Si la réponse ne vous convient pas, vous pouvez saisir gratuitement le médiateur de la consommation : ${v.mediateur}.`],
    ['Vos données', 'Le site ne garde ni votre nom, ni l’adresse étudiée. Stripe garde ce qu’exige un paiement ; le vendeur y voit votre courriel, la date et le montant.'],
  ];
}
