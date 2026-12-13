/*
 * YanguShop translations: French (default), English and Swahili.
 *
 * Two kinds of entries are supported:
 *   - dotted keys, e.g. t('header.login'), defined in the `translations` object below;
 *   - English source phrases, e.g. t('Add product'), translated in ./phrases/fr.js and ./phrases/sw.js.
 * Placeholders use braces: t('{count} items', { count: 3 }).
 */
import frPhrases from './phrases/fr';
import swPhrases from './phrases/sw';


const translations = {
  fr: {
    navigation: {
      home: "Accueil",
      shop: "Boutique",
      apartments: "Appartements",
      myOrders: "Mes commandes",
      cart: "Panier"
    },
    header: {
      search: "Chercher...",
      login: "Connexion",
      signup: "S'inscrire",
      logout: "Déconnexion",
      liveChat: "Chat en direct",
      contact: "Contact",
      help: "Aide",
      trackOrder: "Suivre ma commande",
      shopConfidence: "Achetez en confiance"
    },
    auth: {
      login: "Connexion",
      register: "S'inscrire",
      email: "Adresse e-mail",
      password: "Mot de passe",
      confirmPassword: "Confirmer le mot de passe",
      name: "Nom complet",
      phone: "Numéro de téléphone",
      forgotPassword: "Mot de passe oublié ?",
      signupHere: "Inscrivez-vous ici",
      loginHere: "Connectez-vous ici",
      noAccount: "Vous n'avez pas de compte ?",
      haveAccount: "Vous avez déjà un compte ?",
      submit: "Soumettre",
      rememberMe: "Se souvenir de moi",
      selectCountry: "Sélectionner un pays",
      verify: "Vérifier votre identité",
      welcomeBack: "Bienvenue",
      signInContinue: "Connectez-vous à votre compte pour continuer",
      verifyCode: "Vérifier le code",
      resendCode: "Renvoyer le code",
      invalidEmail: "Veuillez entrer une adresse e-mail valide",
      enterPassword: "Veuillez entrer votre mot de passe",
      userNotFound: "Utilisateur non trouvé",
      invalidPassword: "Mot de passe invalide"
    },
    shopping: {
      products: "Produits",
      price: "Prix",
      category: "Catégorie",
      buy: "Acheter",
      addToCart: "Ajouter au panier",
      addedToCart: "Ajouté au panier",
      removeFromCart: "Retirer du panier",
      quantity: "Quantité",
      checkout: "Passer la commande",
      continueShopping: "Continuer les achats",
      subtotal: "Sous-total",
      shipping: "Livraison",
      tax: "Taxes",
      total: "Total",
      inStock: "En stock",
      outOfStock: "Rupture de stock",
      noProducts: "Aucun produit trouvé",
      searchProducts: "Rechercher des produits",
      details: "Détails",
      notifyMe: "Notifiez-moi",
      viewDetails: "Voir les détails"
    },
    buttons: {
      submit: "Soumettre",
      cancel: "Annuler",
      save: "Enregistrer",
      delete: "Supprimer",
      edit: "Modifier",
      close: "Fermer",
      next: "Suivant",
      previous: "Précédent",
      confirm: "Confirmer",
      apply: "Appliquer",
      clear: "Effacer"
    },
    messages: {
      success: "Succès",
      error: "Erreur",
      warning: "Avertissement",
      info: "Information",
      loading: "Chargement...",
      pleaseWait: "Veuillez patienter...",
      noData: "Aucune donnée",
      notFound: "Non trouvé"
    },
    promo: {
      holidaySale: "VENTE DE VACANCES",
      upTo50Off: "JUSQU'À 50 % DE RÉDUCTION",
      shopDeals: "Achetez les offres"
    },
    categories: {
      all: "Tous",
      shoes: "Chaussures",
      mens: "Hommes",
      womens: "Femmes",
      bags: "Sacs",
      baby: "Bébé",
      phones: "Téléphones",
      laptops: "Ordinateurs",
      electronics: "Électronique",
      drinks: "Boissons",
      apartments: "Appartements",
      sportFitness: "Sports",
      furniture: "Mobilier",
      homeGarden: "Maison",
      agriculture: "Agriculture",
      accessories: "Accessoires"
    },
    categoryDescriptions: {
      all: { kicker: "Tout", description: "Parcourez tous les produits" },
      shoes: { kicker: "Chaussures", description: "Marchez avec style" },
      electronics: { kicker: "Tech", description: "Les derniers gadgets" },
      phones: { kicker: "Mobile", description: "Restez connecté" },
      laptops: { kicker: "Informatique", description: "Puissance et performance" },
      apartments: { kicker: "Immobilier", description: "Trouvez votre maison" },
      drinks: { kicker: "Boissons", description: "Rafraîchissez-vous" },
      sport: { kicker: "Actif", description: "Restez en forme" },
      furniture: { kicker: "Maison", description: "Vie confortable" },
      home: { kicker: "Vie", description: "Espaces magnifiques" }
    },
    banner: {
      newArrivals: "Nouvelles arrivées",
      latest: "Derniers",
      styles: "Styles",
      shopNow: "Acheter maintenant",
      featuredSneaker: "Baskets en vedette",
      sneakerStyle1: "Style de baskets 1",
      sneakers: "Baskets",
      sneakerStyle2: "Style de baskets 2",
      footwear: "Chaussures",
      mensFashionLookbook: "Carnet de style homme",
      mensFashion: "Mode pour hommes",
      exploreCollection: "Explorez la collection",
      womensFashionLookbook: "Carnet de style femme",
      womensFashion: "Mode pour femmes",
      discoverNewLooks: "Découvrez de nouvelles tendances",
      featuredProducts: "Produits en vedette",
      flashDeals: "Offres éclair exclusives",
      limitedTimeOffers: "Sélection à temps limité",
      timeLeft: "Restant"
    },
    footer: {
      aboutUs: "À propos de nous",
      company: "Entreprise",
      contact: "Contact",
      help: "Aide",
      privacy: "Confidentialité",
      terms: "Conditions",
      shipping: "Livraison",
      returns: "Retours",
      faq: "FAQ",
      careers: "Carrières",
      social: "Suivez-nous",
      newsletter: "Newsletter",
      subscribe: "S'abonner",
      allRights: "Tous droits réservés",
      followUs: "Suivez-nous sur les réseaux sociaux"
    },
    product: {
      description: "Description",
      specifications: "Spécifications",
      reviews: "Avis",
      rating: "Note",
      relatedProducts: "Produits connexes",
      buyNow: "Acheter maintenant",
      addToWishlist: "Ajouter à la liste de souhaits",
      inStock: "En stock",
      outOfStock: "Rupture de stock",
      noReviews: "Aucun avis pour le moment",
      viewMore: "Voir plus",
      selectSize: "Sélectionner la taille",
      selectColor: "Sélectionner la couleur",
      featured: "Recommandés"
    },
    cart: {
      cartEmpty: "Votre panier est vide",
      shoppingCart: "Panier",
      yourItems: "Vos articles",
      quantity: "Quantité",
      price: "Prix",
      remove: "Retirer",
      continueShopping: "Continuer les achats",
      proceedToCheckout: "Passer la commande",
      subtotal: "Sous-total",
      shipping: "Livraison",
      tax: "Taxes",
      total: "Total",
      applyCoupon: "Appliquer un coupon",
      couponCode: "Code coupon",
      updateCart: "Mettre à jour le panier"
    },
    checkout: {
      shippingAddress: "Adresse de livraison",
      billingAddress: "Adresse de facturation",
      paymentMethod: "Méthode de paiement",
      cardNumber: "Numéro de carte",
      expiryDate: "Date d'expiration",
      cvv: "CVV",
      firstName: "Prénom",
      lastName: "Nom",
      address: "Adresse",
      city: "Ville",
      state: "Province",
      zipCode: "Code postal",
      country: "Pays",
      phone: "Téléphone",
      email: "Adresse e-mail",
      sameAsShipping: "Même adresse que la livraison",
      placeOrder: "Passer la commande",
      orderSummary: "Résumé de la commande",
      estimatedDelivery: "Livraison estimée"
    },
    dashboard: {
      hello: "Bonjour",
      myDashboard: "Mon tableau de bord",
      myOrders: "Mes commandes",
      myProfile: "Mon profil",
      myAddresses: "Mes adresses",
      myWishlist: "Ma liste de souhaits",
      settings: "Paramètres",
      logout: "Déconnexion",
      recentOrders: "Commandes récentes",
      orderNumber: "Numéro de commande",
      orderDate: "Date de la commande",
      orderStatus: "État de la commande",
      deliveryDate: "Date de livraison",
      pending: "En attente",
      processing: "En cours de traitement",
      shipped: "Expédié",
      delivered: "Livré",
      cancelled: "Annulé"
    },
    home: {
      welcome: "Bienvenue",
      featuredProducts: "Produits recommandés",
      newArrivals: "Nouveautés",
      bestSellers: "Meilleures ventes",
      specialOffers: "Offres spéciales",
      browseCategories: "Parcourir les catégories",
      shopNow: "Acheter maintenant",
      viewAll: "Voir tout"
    },
    apartments: {
      availableApartments: "Appartements disponibles",
      bedrooms: "Chambres",
      bathrooms: "Salles de bain",
      squareFeet: "Pieds carrés",
      price: "Prix",
      monthlyRent: "Loyer mensuel",
      location: "Localisation",
      amenities: "Équipements",
      contactLandlord: "Contacter le propriétaire",
      viewDetails: "Voir les détails",
      filterBy: "Filtrer par",
      sortBy: "Trier par",
      availableNow: "Disponible maintenant",
      availableFrom: "Disponible à partir de",
      photos: "photos",
      perMonth: "par mois",
      sqFt: "pi²",
      bed: "chambre",
      beds: "chambres",
      bath: "salle de bain",
      baths: "salles de bain",
      floor: "Étage",
      more: "plus",
      scheduleTour: "Planifier une visite",
      findingApartments: "À la recherche de l'appartement parfait..."
    },
    common: {
      loading: "Chargement...",
      error: "Erreur",
      success: "Succès",
      warning: "Avertissement",
      confirm: "Confirmer",
      cancel: "Annuler",
      save: "Enregistrer",
      delete: "Supprimer",
      edit: "Modifier",
      close: "Fermer",
      back: "Retour",
      next: "Suivant",
      previous: "Précédent",
      ok: "D'accord",
      yes: "Oui",
      no: "Non",
      noResults: "Aucun résultat trouvé",
      loading_spinner: "Chargement...",
      tryAgain: "Réessayer",
      required: "est requis"
    }
  },
  en: {
    navigation: {
      home: "Home",
      shop: "Shop",
      apartments: "Apartments",
      myOrders: "My Orders",
      cart: "Cart"
    },
    header: {
      search: "Search...",
      login: "Log In",
      signup: "Sign Up",
      logout: "Log Out",
      liveChat: "Live Chat",
      contact: "Contact",
      help: "Help",
      trackOrder: "Track Order",
      shopConfidence: "Shop With Confidence"
    },
    auth: {
      login: "Log In",
      register: "Sign Up",
      email: "Email Address",
      password: "Password",
      confirmPassword: "Confirm Password",
      name: "Full Name",
      phone: "Phone Number",
      forgotPassword: "Forgot Password?",
      signupHere: "Sign up here",
      loginHere: "Log in here",
      noAccount: "Don't have an account?",
      haveAccount: "Already have an account?",
      submit: "Submit",
      rememberMe: "Remember me",
      selectCountry: "Select a country",
      verify: "Verify Your Identity",
      welcomeBack: "Welcome Back",
      signInContinue: "Sign in to your account to continue",
      verifyCode: "Verify Code",
      resendCode: "Resend Code",
      invalidEmail: "Please enter a valid email address",
      enterPassword: "Please enter your password",
      userNotFound: "User not found",
      invalidPassword: "Invalid password"
    },
    shopping: {
      products: "Products",
      price: "Price",
      category: "Category",
      buy: "Buy",
      addToCart: "Add to Cart",
      addedToCart: "Added to Cart",
      removeFromCart: "Remove from Cart",
      quantity: "Quantity",
      checkout: "Checkout",
      continueShopping: "Continue Shopping",
      subtotal: "Subtotal",
      shipping: "Shipping",
      tax: "Tax",
      total: "Total",
      inStock: "In Stock",
      outOfStock: "Out of Stock",
      noProducts: "No products found",
      searchProducts: "Search products",
      details: "Details",
      notifyMe: "Notify me",
      viewDetails: "View Details"
    },
    buttons: {
      submit: "Submit",
      cancel: "Cancel",
      save: "Save",
      delete: "Delete",
      edit: "Edit",
      close: "Close",
      next: "Next",
      previous: "Previous",
      confirm: "Confirm",
      apply: "Apply",
      clear: "Clear"
    },
    messages: {
      success: "Success",
      error: "Error",
      warning: "Warning",
      info: "Information",
      loading: "Loading...",
      pleaseWait: "Please wait...",
      noData: "No data",
      notFound: "Not found"
    },
    promo: {
      holidaySale: "HOLIDAY SALE",
      upTo50Off: "UP TO 50% OFF",
      shopDeals: "Shop Deals"
    },
    categories: {
      all: "All",
      shoes: "Shoes",
      mens: "Men",
      womens: "Women",
      bags: "Bags",
      baby: "Baby",
      phones: "Phones",
      laptops: "Laptops",
      electronics: "Electronics",
      drinks: "Drinks",
      apartments: "Apartments",
      sportFitness: "Sports",
      furniture: "Furniture",
      homeGarden: "Home",
      agriculture: "Agriculture",
      accessories: "Accessories"
    },
    categoryDescriptions: {
      all: { kicker: "Everything", description: "Browse all products" },
      shoes: { kicker: "Footwear", description: "Step in style" },
      electronics: { kicker: "Tech", description: "Latest gadgets" },
      phones: { kicker: "Mobile", description: "Stay connected" },
      laptops: { kicker: "Computing", description: "Power & performance" },
      apartments: { kicker: "Real Estate", description: "Find your home" },
      drinks: { kicker: "Beverages", description: "Refresh yourself" },
      sport: { kicker: "Active", description: "Stay fit" },
      furniture: { kicker: "Home", description: "Comfort living" },
      home: { kicker: "Living", description: "Beautiful spaces" }
    },
    banner: {
      newArrivals: "New Arrivals",
      latest: "Latest",
      styles: "Styles",
      shopNow: "Shop Now",
      featuredSneaker: "Featured Sneaker",
      sneakerStyle1: "Sneaker Style 1",
      sneakers: "Sneakers",
      sneakerStyle2: "Sneaker Style 2",
      footwear: "Footwear",
      mensFashionLookbook: "Men's Fashion Lookbook",
      mensFashion: "Men's Fashion",
      exploreCollection: "Explore the Collection",
      womensFashionLookbook: "Women's Fashion Lookbook",
      womensFashion: "Women's Fashion",
      discoverNewLooks: "Discover New Looks",
      featuredProducts: "Featured Products",
      flashDeals: "Exclusive Flash Deals",
      limitedTimeOffers: "Time-Limited Selection",
      timeLeft: "Left"
    },
    footer: {
      aboutUs: "About Us",
      company: "Company",
      contact: "Contact",
      help: "Help",
      privacy: "Privacy",
      terms: "Terms",
      shipping: "Shipping",
      returns: "Returns",
      faq: "FAQ",
      careers: "Careers",
      social: "Follow Us",
      newsletter: "Newsletter",
      subscribe: "Subscribe",
      allRights: "All Rights Reserved",
      followUs: "Follow us on social media"
    },
    product: {
      description: "Description",
      specifications: "Specifications",
      reviews: "Reviews",
      rating: "Rating",
      relatedProducts: "Related Products",
      buyNow: "Buy Now",
      addToWishlist: "Add to Wishlist",
      inStock: "In Stock",
      outOfStock: "Out of Stock",
      noReviews: "No reviews yet",
      viewMore: "View More",
      selectSize: "Select Size",
      selectColor: "Select Color",
      featured: "Featured"
    },
    cart: {
      cartEmpty: "Your cart is empty",
      shoppingCart: "Shopping Cart",
      yourItems: "Your Items",
      quantity: "Quantity",
      price: "Price",
      remove: "Remove",
      continueShopping: "Continue Shopping",
      proceedToCheckout: "Proceed to Checkout",
      subtotal: "Subtotal",
      shipping: "Shipping",
      tax: "Tax",
      total: "Total",
      applyCoupon: "Apply Coupon",
      couponCode: "Coupon Code",
      updateCart: "Update Cart"
    },
    checkout: {
      shippingAddress: "Shipping Address",
      billingAddress: "Billing Address",
      paymentMethod: "Payment Method",
      cardNumber: "Card Number",
      expiryDate: "Expiry Date",
      cvv: "CVV",
      firstName: "First Name",
      lastName: "Last Name",
      address: "Address",
      city: "City",
      state: "State",
      zipCode: "Zip Code",
      country: "Country",
      phone: "Phone",
      email: "Email Address",
      sameAsShipping: "Same as Shipping Address",
      placeOrder: "Place Order",
      orderSummary: "Order Summary",
      estimatedDelivery: "Estimated Delivery"
    },
    dashboard: {
      hello: "Hello",
      myDashboard: "My Dashboard",
      myOrders: "My Orders",
      myProfile: "My Profile",
      myAddresses: "My Addresses",
      myWishlist: "My Wishlist",
      settings: "Settings",
      logout: "Logout",
      recentOrders: "Recent Orders",
      orderNumber: "Order Number",
      orderDate: "Order Date",
      orderStatus: "Order Status",
      deliveryDate: "Delivery Date",
      pending: "Pending",
      processing: "Processing",
      shipped: "Shipped",
      delivered: "Delivered",
      cancelled: "Cancelled"
    },
    home: {
      welcome: "Welcome",
      featuredProducts: "Featured Products",
      newArrivals: "New Arrivals",
      bestSellers: "Best Sellers",
      specialOffers: "Special Offers",
      browseCategories: "Browse Categories",
      shopNow: "Shop Now",
      viewAll: "View All"
    },
    apartments: {
      availableApartments: "Available Apartments",
      bedrooms: "Bedrooms",
      bathrooms: "Bathrooms",
      squareFeet: "Square Feet",
      price: "Price",
      monthlyRent: "Monthly Rent",
      location: "Location",
      amenities: "Amenities",
      contactLandlord: "Contact Landlord",
      viewDetails: "View Details",
      filterBy: "Filter By",
      sortBy: "Sort By",
      availableNow: "Available now",
      availableFrom: "Available from",
      photos: "photos",
      perMonth: "per month",
      sqFt: "sq ft",
      bed: "bed",
      beds: "beds",
      bath: "bath",
      baths: "baths",
      floor: "Floor",
      more: "more",
      scheduleTour: "Schedule tour",
      findingApartments: "Finding your perfect apartment..."
    },
    common: {
      loading: "Loading...",
      error: "Error",
      success: "Success",
      warning: "Warning",
      confirm: "Confirm",
      cancel: "Cancel",
      save: "Save",
      delete: "Delete",
      edit: "Edit",
      close: "Close",
      back: "Back",
      next: "Next",
      previous: "Previous",
      ok: "OK",
      yes: "Yes",
      no: "No",
      noResults: "No results found",
      loading_spinner: "Loading...",
      tryAgain: "Try Again",
      required: "is required"
    }
  },
  sw: {
    navigation: {
      home: "Mwanzo",
      shop: "Duka",
      apartments: "Nyumba",
      myOrders: "Oda zangu",
      cart: "Kikapu"
    },
    header: {
      search: "Tafuta...",
      login: "Ingia",
      signup: "Jisajili",
      logout: "Toka",
      liveChat: "Gumzo la moja kwa moja",
      contact: "Wasiliana nasi",
      help: "Msaada",
      trackOrder: "Fuatilia oda",
      shopConfidence: "Nunua kwa uhakika"
    },
    auth: {
      login: "Ingia",
      register: "Jisajili",
      email: "Anwani ya barua pepe",
      password: "Nenosiri",
      confirmPassword: "Thibitisha nenosiri",
      name: "Jina kamili",
      phone: "Namba ya simu",
      forgotPassword: "Umesahau nenosiri?",
      signupHere: "Jisajili hapa",
      loginHere: "Ingia hapa",
      noAccount: "Huna akaunti?",
      haveAccount: "Tayari una akaunti?",
      submit: "Tuma",
      rememberMe: "Nikumbuke",
      selectCountry: "Chagua nchi",
      verify: "Thibitisha utambulisho wako",
      welcomeBack: "Karibu tena",
      signInContinue: "Ingia kwenye akaunti yako ili kuendelea",
      verifyCode: "Thibitisha msimbo",
      resendCode: "Tuma msimbo tena",
      invalidEmail: "Tafadhali weka anwani sahihi ya barua pepe",
      enterPassword: "Tafadhali weka nenosiri lako",
      userNotFound: "Mtumiaji hakupatikana",
      invalidPassword: "Nenosiri si sahihi"
    },
    shopping: {
      products: "Bidhaa",
      price: "Bei",
      category: "Kategoria",
      buy: "Nunua",
      addToCart: "Ongeza kwenye kikapu",
      addedToCart: "Imeongezwa kwenye kikapu",
      removeFromCart: "Ondoa kwenye kikapu",
      quantity: "Idadi",
      checkout: "Lipa",
      continueShopping: "Endelea kununua",
      subtotal: "Jumla ndogo",
      shipping: "Uwasilishaji",
      tax: "Kodi",
      total: "Jumla",
      inStock: "Ipo",
      outOfStock: "Imeisha",
      noProducts: "Hakuna bidhaa iliyopatikana",
      searchProducts: "Tafuta bidhaa",
      details: "Maelezo",
      notifyMe: "Nijulishe",
      viewDetails: "Tazama maelezo"
    },
    buttons: {
      submit: "Tuma",
      cancel: "Ghairi",
      save: "Hifadhi",
      delete: "Futa",
      edit: "Hariri",
      close: "Funga",
      next: "Inayofuata",
      previous: "Iliyotangulia",
      confirm: "Thibitisha",
      apply: "Tumia",
      clear: "Futa yote"
    },
    messages: {
      success: "Imefanikiwa",
      error: "Hitilafu",
      warning: "Tahadhari",
      info: "Taarifa",
      loading: "Inapakia...",
      pleaseWait: "Tafadhali subiri...",
      noData: "Hakuna data",
      notFound: "Haikupatikana"
    },
    promo: {
      holidaySale: "OFA ZA SIKUKUU",
      upTo50Off: "PUNGUZO HADI 50%",
      shopDeals: "Nunua ofa"
    },
    categories: {
      all: "Zote",
      shoes: "Viatu",
      mens: "Wanaume",
      womens: "Wanawake",
      bags: "Mikoba",
      baby: "Watoto wachanga",
      phones: "Simu",
      laptops: "Kompyuta mpakato",
      electronics: "Elektroniki",
      drinks: "Vinywaji",
      apartments: "Nyumba",
      sportFitness: "Michezo",
      furniture: "Samani",
      homeGarden: "Nyumbani",
      agriculture: "Kilimo",
      accessories: "Vifaa vya ziada"
    },
    categoryDescriptions: {
      all: { kicker: "Kila kitu", description: "Tazama bidhaa zote" },
      shoes: { kicker: "Viatu", description: "Tembea kwa mtindo" },
      electronics: { kicker: "Teknolojia", description: "Vifaa vya kisasa" },
      phones: { kicker: "Simu", description: "Endelea kuwasiliana" },
      laptops: { kicker: "Kompyuta", description: "Nguvu na utendaji" },
      apartments: { kicker: "Majengo", description: "Pata nyumba yako" },
      drinks: { kicker: "Vinywaji", description: "Jiburudishe" },
      sport: { kicker: "Mazoezi", description: "Baki na afya njema" },
      furniture: { kicker: "Nyumbani", description: "Maisha ya starehe" },
      home: { kicker: "Maisha", description: "Mazingira mazuri" }
    },
    banner: {
      newArrivals: "Bidhaa mpya",
      latest: "Za karibuni",
      styles: "Mitindo",
      shopNow: "Nunua sasa",
      featuredSneaker: "Viatu vya michezo vilivyoangaziwa",
      sneakerStyle1: "Mtindo wa viatu 1",
      sneakers: "Viatu vya michezo",
      sneakerStyle2: "Mtindo wa viatu 2",
      footwear: "Viatu",
      mensFashionLookbook: "Mitindo ya wanaume",
      mensFashion: "Mitindo ya wanaume",
      exploreCollection: "Gundua mkusanyiko",
      womensFashionLookbook: "Mitindo ya wanawake",
      womensFashion: "Mitindo ya wanawake",
      discoverNewLooks: "Gundua mitindo mipya",
      featuredProducts: "Bidhaa zilizoangaziwa",
      flashDeals: "Ofa maalum za haraka",
      limitedTimeOffers: "Chaguo za muda mfupi",
      timeLeft: "Muda uliobaki"
    },
    footer: {
      aboutUs: "Kuhusu sisi",
      company: "Kampuni",
      contact: "Mawasiliano",
      help: "Msaada",
      privacy: "Faragha",
      terms: "Masharti",
      shipping: "Uwasilishaji",
      returns: "Kurejesha bidhaa",
      faq: "Maswali yanayoulizwa mara kwa mara",
      careers: "Ajira",
      social: "Tufuate",
      newsletter: "Jarida",
      subscribe: "Jiandikishe",
      allRights: "Haki zote zimehifadhiwa",
      followUs: "Tufuate kwenye mitandao ya kijamii"
    },
    product: {
      description: "Maelezo",
      specifications: "Vipimo",
      reviews: "Maoni",
      rating: "Ukadiriaji",
      relatedProducts: "Bidhaa zinazohusiana",
      buyNow: "Nunua sasa",
      addToWishlist: "Ongeza kwenye orodha ya matamanio",
      inStock: "Ipo",
      outOfStock: "Imeisha",
      noReviews: "Bado hakuna maoni",
      viewMore: "Tazama zaidi",
      selectSize: "Chagua ukubwa",
      selectColor: "Chagua rangi",
      featured: "Zilizoangaziwa"
    },
    cart: {
      cartEmpty: "Kikapu chako ni tupu",
      shoppingCart: "Kikapu cha ununuzi",
      yourItems: "Bidhaa zako",
      quantity: "Idadi",
      price: "Bei",
      remove: "Ondoa",
      continueShopping: "Endelea kununua",
      proceedToCheckout: "Endelea kulipa",
      subtotal: "Jumla ndogo",
      shipping: "Uwasilishaji",
      tax: "Kodi",
      total: "Jumla",
      applyCoupon: "Tumia kuponi",
      couponCode: "Msimbo wa kuponi",
      updateCart: "Sasisha kikapu"
    },
    checkout: {
      shippingAddress: "Anwani ya uwasilishaji",
      billingAddress: "Anwani ya malipo",
      paymentMethod: "Njia ya malipo",
      cardNumber: "Namba ya kadi",
      expiryDate: "Tarehe ya mwisho wa matumizi",
      cvv: "CVV",
      firstName: "Jina la kwanza",
      lastName: "Jina la ukoo",
      address: "Anwani",
      city: "Jiji",
      state: "Mkoa",
      zipCode: "Msimbo wa posta",
      country: "Nchi",
      phone: "Simu",
      email: "Anwani ya barua pepe",
      sameAsShipping: "Sawa na anwani ya uwasilishaji",
      placeOrder: "Weka oda",
      orderSummary: "Muhtasari wa oda",
      estimatedDelivery: "Makadirio ya uwasilishaji"
    },
    dashboard: {
      hello: "Habari",
      myDashboard: "Dashibodi yangu",
      myOrders: "Oda zangu",
      myProfile: "Wasifu wangu",
      myAddresses: "Anwani zangu",
      myWishlist: "Orodha yangu ya matamanio",
      settings: "Mipangilio",
      logout: "Toka",
      recentOrders: "Oda za karibuni",
      orderNumber: "Namba ya oda",
      orderDate: "Tarehe ya oda",
      orderStatus: "Hali ya oda",
      deliveryDate: "Tarehe ya uwasilishaji",
      pending: "Inasubiri",
      processing: "Inashughulikiwa",
      shipped: "Imesafirishwa",
      delivered: "Imewasilishwa",
      cancelled: "Imeghairiwa"
    },
    home: {
      welcome: "Karibu",
      featuredProducts: "Bidhaa zilizoangaziwa",
      newArrivals: "Bidhaa mpya",
      bestSellers: "Zinazouzwa zaidi",
      specialOffers: "Ofa maalum",
      browseCategories: "Tazama kategoria",
      shopNow: "Nunua sasa",
      viewAll: "Tazama zote"
    },
    apartments: {
      availableApartments: "Nyumba zinazopatikana",
      bedrooms: "Vyumba vya kulala",
      bathrooms: "Bafu",
      squareFeet: "Futi za mraba",
      price: "Bei",
      monthlyRent: "Kodi ya mwezi",
      location: "Mahali",
      amenities: "Huduma",
      contactLandlord: "Wasiliana na mwenye nyumba",
      viewDetails: "Tazama maelezo",
      filterBy: "Chuja kwa",
      sortBy: "Panga kwa",
      availableNow: "Inapatikana sasa",
      availableFrom: "Inapatikana kuanzia",
      photos: "picha",
      perMonth: "kwa mwezi",
      sqFt: "futi²",
      bed: "chumba",
      beds: "vyumba",
      bath: "bafu",
      baths: "bafu",
      floor: "Ghorofa",
      more: "zaidi",
      scheduleTour: "Panga kutembelea",
      findingApartments: "Tunakutafutia nyumba inayokufaa..."
    },
    common: {
      loading: "Inapakia...",
      error: "Hitilafu",
      success: "Imefanikiwa",
      warning: "Tahadhari",
      confirm: "Thibitisha",
      cancel: "Ghairi",
      save: "Hifadhi",
      delete: "Futa",
      edit: "Hariri",
      close: "Funga",
      back: "Rudi",
      next: "Inayofuata",
      previous: "Iliyotangulia",
      ok: "Sawa",
      yes: "Ndiyo",
      no: "Hapana",
      noResults: "Hakuna matokeo yaliyopatikana",
      loading_spinner: "Inapakia...",
      tryAgain: "Jaribu tena",
      required: "inahitajika"
    }
  }
};

export const LANGUAGES = [
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'sw', label: 'Kiswahili', short: 'SW' },
];
export const DEFAULT_LANGUAGE = 'fr';
const SUPPORTED = LANGUAGES.map((l) => l.code);
const PHRASES = { fr: frPhrases, sw: swPhrases };
const STORAGE_KEY = 'language';

function readStoredLanguage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return SUPPORTED.includes(stored) ? stored : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

let currentLanguage = readStoredLanguage();
if (typeof document !== 'undefined') document.documentElement.lang = currentLanguage;

function lookupKey(lang, key) {
  if (!key.includes('.') || /\s/.test(key)) return undefined;
  let value = translations[lang];
  for (const part of key.split('.')) value = value?.[part];
  return typeof value === 'string' ? value : undefined;
}

function interpolate(text, vars) {
  if (!vars || typeof text !== 'string') return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : match));
}

/**
 * Translate a dotted key or an English phrase.
 * t(key), t(key, vars), and the older t(key, lang) are all accepted.
 */
export const t = (key, langOrVars = null, maybeVars = null) => {
  if (key === null || key === undefined || key === '') return '';
  const lang = typeof langOrVars === 'string' && SUPPORTED.includes(langOrVars) ? langOrVars : currentLanguage;
  const vars = typeof langOrVars === 'object' && langOrVars !== null ? langOrVars : maybeVars;
  const text = String(key);

  const keyed = lookupKey(lang, text) ?? (lang !== 'en' ? undefined : undefined);
  if (keyed !== undefined) return interpolate(keyed, vars);

  if (lang !== 'en') {
    const phrase = PHRASES[lang]?.[text];
    if (phrase !== undefined) return interpolate(phrase, vars);
  }

  // English, or a phrase not translated yet: use the English text (or the English keyed value).
  const english = lookupKey('en', text);
  return interpolate(english ?? text, vars);
};

/** Locale tag used for numbers and dates. */
export const intlLocale = (lang = currentLanguage) => ({ fr: 'fr-FR', en: 'en-GB', sw: 'sw-KE' }[lang] || 'fr-FR');

export const setLanguage = (lang) => {
  if (!SUPPORTED.includes(lang) || lang === currentLanguage) return;
  currentLanguage = lang;
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* private mode */ }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  window.dispatchEvent(new CustomEvent('languageChange', { detail: { language: lang } }));
};

export const getCurrentLanguage = () => currentLanguage;

export const hasStoredLanguage = () => {
  try { return SUPPORTED.includes(localStorage.getItem(STORAGE_KEY)); } catch { return false; }
};

export const getTranslations = (lang = null) => translations[lang || currentLanguage];

export default { t, setLanguage, getCurrentLanguage, getTranslations, LANGUAGES, DEFAULT_LANGUAGE };
