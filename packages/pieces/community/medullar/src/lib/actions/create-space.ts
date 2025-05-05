import { medullarAuth } from '../../index';
import { createAction, Property } from '@activepieces/pieces-framework';
import { httpClient, HttpMethod } from '@activepieces/pieces-common';

export const createSpace = createAction({
  auth: medullarAuth,
  name: 'createSpace',
  displayName: 'Create new Space',
  description: 'Create a new Space.',
  props: {
    space_name: Property.ShortText({
      displayName: 'Space Name',
      required: true,
    }),
  },
  async run(context) {
    const userResponse = await httpClient.sendRequest({
      method: HttpMethod.GET,
      url: 'https://api.medullar.com/auth/v1/users/me/',
      headers: {
        Authorization: `Bearer ${context.auth}`,
      },
    });

    const userData = userResponse.body;

    
    if (!userData) {
      throw new Error('User data not found.');
    }

    if (!userData.company) {
      throw new Error('User does not belong to any company.');
    }

    const spaceResponse = await httpClient.sendRequest({
      method: HttpMethod.POST,
      url: 'https://api.medullar.com/explorator/v1/spaces/',
      body: {
        name: context.propsValue['space_name'],
        company: {
          uuid: userData.company.uuid,
        },
      },
      headers: {
        Authorization: `Bearer ${context.auth}`,
      },
    });

    return spaceResponse.body;
  },
});
